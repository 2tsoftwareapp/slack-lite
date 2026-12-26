use serde_json::Value;

/// Extracts rich Slack Block Kit `blocks` (tables, markdown blocks, headers, rich_text)
/// into Slack mrkdwn + GFM table text when `blocks` contains structured content that
/// Slack's plain `text` fallback omits or flattens (e.g. `table`, `markdown`, `header`).
pub fn extract_blocks_text(item: &Value) -> Option<String> {
    let blocks = item.get("blocks").and_then(Value::as_array)?;
    if blocks.is_empty() {
        return None;
    }

    let has_rich_structure = blocks
        .iter()
        .any(|b| match b.get("type").and_then(Value::as_str) {
            Some("table" | "markdown" | "header") => true,
            Some("rich_text") => b
                .get("elements")
                .and_then(Value::as_array)
                .map(|els| {
                    els.iter()
                        .any(|e| e.get("type").and_then(Value::as_str) == Some("rich_text_heading"))
                })
                .unwrap_or(false),
            _ => false,
        });
    if !has_rich_structure {
        return None;
    }

    let mut parts: Vec<String> = Vec::new();
    for block in blocks {
        let Some(kind) = block.get("type").and_then(Value::as_str) else {
            continue;
        };
        match kind {
            "header" => {
                let text = block
                    .pointer("/text/text")
                    .and_then(Value::as_str)
                    .or_else(|| block.get("text").and_then(Value::as_str));
                if let Some(t) = text.filter(|s| !s.trim().is_empty()) {
                    parts.push(format!("### {}", t.trim()));
                }
            }
            "context" => {
                if let Some(els) = block.get("elements").and_then(Value::as_array) {
                    let line: String = els
                        .iter()
                        .filter_map(|e| e.get("text").and_then(Value::as_str))
                        .collect::<Vec<_>>()
                        .join(" ");
                    if !line.trim().is_empty() {
                        parts.push(line.trim().to_string());
                    }
                }
            }
            "markdown" => {
                if let Some(t) = block.get("text").and_then(Value::as_str) {
                    if !t.trim().is_empty() {
                        parts.push(t.trim().to_string());
                    }
                }
            }
            "section" => {
                if let Some(t) = block.pointer("/text/text").and_then(Value::as_str) {
                    if !t.trim().is_empty() {
                        parts.push(t.trim().to_string());
                    }
                }
            }
            "table" => {
                if let Some(md_table) = render_table_block(block) {
                    parts.push(md_table);
                }
            }
            "rich_text" => {
                if let Some(rt) = render_rich_text_block(block) {
                    if !rt.trim().is_empty() {
                        parts.push(rt);
                    }
                }
            }
            "divider" => parts.push("---".to_string()),
            _ => {}
        }
    }

    if parts.is_empty() {
        None
    } else {
        Some(parts.join("\n\n"))
    }
}

fn render_table_block(block: &Value) -> Option<String> {
    let rows = block.get("rows").and_then(Value::as_array)?;
    if rows.is_empty() {
        return None;
    }

    let mut grid: Vec<Vec<String>> = Vec::new();
    let mut max_cols = 0usize;

    for row in rows {
        let Some(cells) = row.as_array() else {
            continue;
        };
        let parsed: Vec<String> = cells
            .iter()
            .map(|cell| {
                let raw = cell
                    .get("text")
                    .and_then(Value::as_str)
                    .map(str::to_string)
                    .or_else(|| {
                        cell.pointer("/text/text")
                            .and_then(Value::as_str)
                            .map(str::to_string)
                    })
                    .or_else(|| {
                        cell.get("raw_text")
                            .and_then(Value::as_str)
                            .map(str::to_string)
                    })
                    .or_else(|| render_rich_text_block(cell))
                    .unwrap_or_default();
                raw.replace('\n', " ")
                    .replace('|', "\\|")
                    .trim()
                    .to_string()
            })
            .collect();
        max_cols = max_cols.max(parsed.len());
        grid.push(parsed);
    }

    if grid.is_empty() || max_cols == 0 {
        return None;
    }

    let pad_row = |r: &[String]| -> String {
        let mut cols = Vec::with_capacity(max_cols);
        for i in 0..max_cols {
            cols.push(r.get(i).map(String::as_str).unwrap_or(""));
        }
        format!("| {} |", cols.join(" | "))
    };

    let mut lines = Vec::with_capacity(grid.len() + 1);
    lines.push(pad_row(&grid[0]));
    lines.push(format!("| {} |", vec!["---"; max_cols].join(" | ")));
    for row in grid.iter().skip(1) {
        lines.push(pad_row(row));
    }
    Some(lines.join("\n"))
}

fn render_rich_text_block(block: &Value) -> Option<String> {
    let elements = block.get("elements").and_then(Value::as_array)?;
    let mut out: Vec<String> = Vec::new();

    for el in elements {
        let Some(kind) = el.get("type").and_then(Value::as_str) else {
            continue;
        };
        match kind {
            "rich_text_heading" => {
                let s = render_inline_elements(el);
                if !s.trim().is_empty() {
                    out.push(format!("### {}", s.trim()));
                }
            }
            "rich_text_section" => {
                let s = render_inline_elements(el);
                if !s.is_empty() {
                    out.push(s);
                }
            }
            "rich_text_list" => {
                let style = el.get("style").and_then(Value::as_str).unwrap_or("bullet");
                if let Some(items) = el.get("elements").and_then(Value::as_array) {
                    let list_lines: Vec<String> = items
                        .iter()
                        .enumerate()
                        .map(|(idx, item)| {
                            let body = render_inline_elements(item);
                            if style == "ordered" {
                                format!("{}. {}", idx + 1, body)
                            } else {
                                format!("• {}", body)
                            }
                        })
                        .collect();
                    if !list_lines.is_empty() {
                        out.push(list_lines.join("\n"));
                    }
                }
            }
            "rich_text_quote" => {
                let body = render_inline_elements(el);
                let quoted = body
                    .split('\n')
                    .map(|l| format!("> {l}"))
                    .collect::<Vec<_>>()
                    .join("\n");
                out.push(quoted);
            }
            "rich_text_preformatted" => {
                let body = render_inline_elements(el);
                out.push(format!("```\n{}\n```", body.trim_end_matches('\n')));
            }
            _ => {}
        }
    }

    if out.is_empty() {
        None
    } else {
        Some(out.join("\n"))
    }
}

fn render_inline_elements(container: &Value) -> String {
    let Some(elements) = container.get("elements").and_then(Value::as_array) else {
        return String::new();
    };
    let mut out = String::new();
    for el in elements {
        let Some(kind) = el.get("type").and_then(Value::as_str) else {
            continue;
        };
        match kind {
            "text" => {
                let raw = el.get("text").and_then(Value::as_str).unwrap_or("");
                let style = el.get("style");
                let mut s = raw.to_string();
                if style.and_then(|st| st.get("code")).and_then(Value::as_bool) == Some(true) {
                    s = format!("`{s}`");
                }
                if style.and_then(|st| st.get("bold")).and_then(Value::as_bool) == Some(true) {
                    s = format!("*{s}*");
                }
                if style
                    .and_then(|st| st.get("italic"))
                    .and_then(Value::as_bool)
                    == Some(true)
                {
                    s = format!("_{s}_");
                }
                if style
                    .and_then(|st| st.get("strike"))
                    .and_then(Value::as_bool)
                    == Some(true)
                {
                    s = format!("~{s}~");
                }
                out.push_str(&s);
            }
            "user" => {
                if let Some(uid) = el.get("user_id").and_then(Value::as_str) {
                    out.push_str(&format!("<@{uid}>"));
                }
            }
            "channel" => {
                if let Some(cid) = el.get("channel_id").and_then(Value::as_str) {
                    out.push_str(&format!("<#{cid}>"));
                }
            }
            "broadcast" => {
                if let Some(range) = el.get("range").and_then(Value::as_str) {
                    out.push_str(&format!("<!{range}>"));
                }
            }
            "link" => {
                if let Some(url) = el.get("url").and_then(Value::as_str) {
                    let label = el
                        .get("text")
                        .and_then(Value::as_str)
                        .filter(|t| !t.is_empty());
                    let is_web = url.starts_with("http://")
                        || url.starts_with("https://")
                        || url.starts_with("mailto:");
                    if !is_web {
                        out.push_str(label.unwrap_or(url));
                    } else if let Some(lbl) = label {
                        out.push_str(&format!("<{url}|{lbl}>"));
                    } else {
                        out.push_str(&format!("<{url}>"));
                    }
                }
            }
            "emoji" => {
                if let Some(name) = el.get("name").and_then(Value::as_str) {
                    out.push_str(&format!(":{name}:"));
                }
            }
            _ => {}
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn extracts_slack_table_raw_text_and_rich_text_headings() {
        let msg = json!({
            "text": "fallback, with interactive elements",
            "blocks": [
                {
                    "type": "rich_text",
                    "elements": [
                        {
                            "type": "rich_text_heading",
                            "elements": [{ "type": "text", "text": "Các phương án" }]
                        }
                    ]
                },
                {
                    "type": "table",
                    "rows": [
                        [
                            { "type": "raw_text", "text": "Phương án" },
                            { "type": "raw_text", "text": "Đánh giá" }
                        ],
                        [
                            { "type": "raw_text", "text": "A. Bù \"0\"" },
                            {
                                "type": "rich_text",
                                "elements": [{
                                    "type": "rich_text_section",
                                    "elements": [{ "type": "text", "text": "Đề xuất", "style": { "bold": true } }]
                                }]
                            }
                        ]
                    ]
                }
            ]
        });

        let extracted = extract_blocks_text(&msg).expect("should extract blocks");
        assert!(extracted.contains("### Các phương án"));
        assert!(extracted.contains("| Phương án | Đánh giá |"));
        assert!(extracted.contains("| --- | --- |"));
        assert!(extracted.contains("| A. Bù \"0\" | *Đề xuất* |"));
    }
}

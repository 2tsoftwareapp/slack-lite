fn decode_html_entities(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let bytes = input.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'&' {
            if let Some(semi_rel) = input[i..].find(';') {
                let entity = &input[i + 1..i + semi_rel];
                let decoded = match entity {
                    "amp" => Some("&".to_string()),
                    "lt" => Some("<".to_string()),
                    "gt" => Some(">".to_string()),
                    "quot" => Some("\"".to_string()),
                    "#39" | "apos" => Some("'".to_string()),
                    "nbsp" => Some(" ".to_string()),
                    _ if entity.starts_with("#x") || entity.starts_with("#X") => {
                        u32::from_str_radix(&entity[2..], 16)
                            .ok()
                            .and_then(char::from_u32)
                            .map(|c| c.to_string())
                    }
                    _ if entity.starts_with('#') => entity[1..]
                        .parse::<u32>()
                        .ok()
                        .and_then(char::from_u32)
                        .map(|c| c.to_string()),
                    _ => None,
                };
                if let Some(ch) = decoded {
                    out.push_str(&ch);
                    i += semi_rel + 1;
                    continue;
                }
            }
        }
        let ch = input[i..].chars().next().unwrap_or(' ');
        out.push(ch);
        i += ch.len_utf8();
    }
    out
}

fn extract_attr(tag: &str, attr_name: &str) -> Option<String> {
    let lower = tag.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    let needle = attr_name.as_bytes();
    let mut search_from = 0;

    while let Some(rel) = lower[search_from..].find(attr_name) {
        let pos = search_from + rel;
        let boundary_ok = pos > 0 && bytes[pos - 1].is_ascii_whitespace();
        let after_name = pos + needle.len();
        search_from = after_name;
        if !boundary_ok {
            continue;
        }
        let rest_after_name = tag[after_name..].trim_start();
        let Some(after_eq) = rest_after_name.strip_prefix('=') else {
            continue;
        };
        let rest = after_eq.trim_start();
        let (quote, after) = if let Some(s) = rest.strip_prefix('"') {
            ('"', s)
        } else if let Some(s) = rest.strip_prefix('\'') {
            ('\'', s)
        } else {
            let end = rest
                .find(|c: char| c.is_whitespace() || c == '>')
                .unwrap_or(rest.len());
            return Some(decode_html_entities(&rest[..end]));
        };
        let end = after.find(quote)?;
        return Some(decode_html_entities(&after[..end]));
    }
    None
}

fn push_inline(
    target_link: &mut String,
    has_link: bool,
    target_cell: &mut String,
    in_cell: bool,
    target_out: &mut String,
    s: &str,
) {
    if has_link {
        target_link.push_str(s);
    } else if in_cell {
        target_cell.push_str(s);
    } else {
        target_out.push_str(s);
    }
}

fn strip_ignored_blocks(html: &str) -> String {
    let mut out = html.to_string();
    for tag in ["head", "style", "script", "svg"] {
        let open_pat = format!("<{tag}");
        let close_pat = format!("</{tag}>");
        loop {
            let lower = out.to_ascii_lowercase();
            let Some(start) = lower.find(&open_pat) else {
                break;
            };
            if let Some(end_rel) = lower[start..].find(&close_pat) {
                out.replace_range(start..start + end_rel + close_pat.len(), "");
            } else {
                out.truncate(start);
                break;
            }
        }
    }
    out
}

/// Converts Slack Canvas (Quip) HTML into clean GFM Markdown while leaving plain Markdown untouched.
pub fn canvas_html_to_markdown(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let lower_check = trimmed.to_ascii_lowercase();
    let looks_html = [
        "<html", "<body", "<h1", "<h2", "<h3", "<p", "<div", "<ul", "<ol", "<li", "<br", "<pre",
        "<table", "<span", "<lnk", "<a ",
    ]
    .iter()
    .any(|pat| lower_check.contains(pat));
    if !looks_html {
        return trimmed.to_string();
    }

    let cleaned = strip_ignored_blocks(trimmed);
    let mut out = String::with_capacity(cleaned.len());
    let mut in_tag = false;
    let mut tag_buf = String::new();
    let mut in_pre = false;
    let mut in_checklist = false;
    let mut ol_index: Option<usize> = None;
    let mut link_href: Option<String> = None;
    let mut link_text = String::new();
    let mut table_row_cells: Vec<String> = Vec::new();
    let mut in_cell = false;
    let mut cell_buf = String::new();
    let mut table_header_emitted = false;
    let mut last_was_space = false;

    for ch in cleaned.chars() {
        if ch == '<' {
            in_tag = true;
            tag_buf.clear();
            continue;
        }
        if ch == '>' && in_tag {
            in_tag = false;
            let tag = tag_buf.trim();
            let lower = tag.to_ascii_lowercase();
            let name = lower
                .trim_start_matches('/')
                .split(|c: char| c.is_whitespace() || c == '/')
                .next()
                .unwrap_or("");
            let is_close = lower.starts_with('/');

            match (name, is_close) {
                ("h1", false) => out.push_str("\n\n# "),
                ("h2", false) => out.push_str("\n\n## "),
                ("h3", false) => out.push_str("\n\n### "),
                ("h4", false) => out.push_str("\n\n#### "),
                ("h1" | "h2" | "h3" | "h4", true) => out.push_str("\n\n"),
                ("p" | "div", true) if !in_cell => out.push('\n'),
                ("br", _) => {
                    if in_cell {
                        cell_buf.push(' ');
                    } else {
                        out.push('\n');
                    }
                }
                ("hr", _) => out.push_str("\n\n---\n\n"),
                ("b" | "strong", _) => {
                    push_inline(&mut link_text, link_href.is_some(), &mut cell_buf, in_cell, &mut out, "**");
                }
                ("i" | "em", _) => {
                    push_inline(&mut link_text, link_href.is_some(), &mut cell_buf, in_cell, &mut out, "*");
                }
                ("s" | "del" | "strike", _) => {
                    push_inline(&mut link_text, link_href.is_some(), &mut cell_buf, in_cell, &mut out, "~~");
                }
                ("a" | "lnk", false) => {
                    link_href = extract_attr(tag, "href")
                        .or_else(|| extract_attr(tag, "url"))
                        .or_else(|| extract_attr(tag, "data-href"))
                        .or_else(|| extract_attr(tag, "data-url"))
                        .map(|u| u.trim().to_string())
                        .filter(|u| !u.is_empty());
                    link_text.clear();
                }
                ("a" | "lnk", true) => {
                    let clean_label = link_text
                        .trim()
                        .replace('\n', " ")
                        .replace('[', "\\[")
                        .replace(']', "\\]");
                    let rendered = match link_href.take() {
                        Some(href) if !clean_label.is_empty() => {
                            format!("[{clean_label}](<{href}>)")
                        }
                        Some(href) => format!("[{href}](<{href}>)"),
                        None => clean_label,
                    };
                    if in_cell {
                        cell_buf.push_str(&rendered);
                    } else {
                        out.push_str(&rendered);
                    }
                    link_text.clear();
                }
                ("img", false) => {
                    if let Some(src) = extract_attr(tag, "src").filter(|s| s.starts_with("https://")) {
                        let alt = extract_attr(tag, "alt").unwrap_or_default();
                        out.push_str(&format!("\n![{alt}]({src})\n"));
                    }
                }
                ("ul", false) => {
                    in_checklist = lower.contains("checklist");
                    ol_index = None;
                    out.push('\n');
                }
                ("ol", false) => {
                    in_checklist = false;
                    ol_index = Some(0);
                    out.push('\n');
                }
                ("ul" | "ol", true) => {
                    in_checklist = false;
                    ol_index = None;
                    out.push('\n');
                }
                ("li", false) => {
                    let is_checked = (lower.contains("checked") && !lower.contains("unchecked"))
                        || lower.contains("data-checked=\"true\"");
                    let is_unchecked = lower.contains("unchecked")
                        || lower.contains("data-checked=\"false\"")
                        || in_checklist;
                    if is_checked {
                        out.push_str("\n- [x] ");
                    } else if is_unchecked {
                        out.push_str("\n- [ ] ");
                    } else if let Some(idx) = ol_index.as_mut() {
                        *idx += 1;
                        out.push_str(&format!("\n{idx}. "));
                    } else {
                        out.push_str("\n- ");
                    }
                }
                ("blockquote", false) => out.push_str("\n> "),
                ("blockquote", true) => out.push('\n'),
                ("pre", false) => {
                    in_pre = true;
                    out.push_str("\n```\n");
                }
                ("pre", true) => {
                    in_pre = false;
                    out.push_str("\n```\n");
                }
                ("code", _) if !in_pre => {
                    push_inline(&mut link_text, link_href.is_some(), &mut cell_buf, in_cell, &mut out, "`");
                }
                ("table", false) => {
                    table_header_emitted = false;
                    out.push('\n');
                }
                ("table", true) => out.push('\n'),
                ("tr", false) => table_row_cells.clear(),
                ("th" | "td", false) => {
                    in_cell = true;
                    cell_buf.clear();
                }
                ("th" | "td", true) => {
                    in_cell = false;
                    table_row_cells.push(cell_buf.trim().replace('|', "\\|"));
                    cell_buf.clear();
                }
                ("tr", true) => {
                    if !table_row_cells.is_empty() {
                        out.push_str(&format!("\n| {} |", table_row_cells.join(" | ")));
                        if !table_header_emitted {
                            let sep = vec!["---"; table_row_cells.len()].join(" | ");
                            out.push_str(&format!("\n| {sep} |"));
                            table_header_emitted = true;
                        }
                        table_row_cells.clear();
                    }
                }
                _ => {}
            }
            last_was_space = out.ends_with(['\n', ' ']);
            continue;
        }
        if in_tag {
            tag_buf.push(ch);
            continue;
        }

        let normalized_ch = if in_pre {
            ch
        } else if ch.is_whitespace() {
            if last_was_space {
                continue;
            }
            ' '
        } else {
            ch
        };
        last_was_space = normalized_ch == ' ';

        if link_href.is_some() {
            link_text.push(normalized_ch);
        } else if in_cell {
            cell_buf.push(normalized_ch);
        } else {
            out.push(normalized_ch);
        }
    }

    let decoded = decode_html_entities(&out);
    let mut normalized = Vec::new();
    let mut blank_run = 0u8;
    for line in decoded.lines() {
        let l = line.trim_end();
        if l.trim().is_empty() {
            blank_run += 1;
            if blank_run <= 1 && !normalized.is_empty() {
                normalized.push(String::new());
            }
        } else {
            blank_run = 0;
            normalized.push(l.trim_start_matches(' ').to_string());
        }
    }
    normalized.join("\n").trim().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_slack_quip_html_with_inline_formatting_links_and_tables() {
        let html = r#"<!DOCTYPE html><html><head><style>body{color:red}</style></head><body>
            <h1 id='a'>Release Checklist</h1>
            <p>Ship <b>SlackLite</b> &amp; read <a href="https://slack.com">docs</a>.</p>
            <ul class='checklist'>
              <li class='checked'>Build binary</li>
              <li class='unchecked'>Smoke test</li>
            </ul>
            <table><tr><th>Item</th><th>Status</th></tr><tr><td>Canvas</td><td>Done</td></tr></table>
        </body></html>"#;
        let md = canvas_html_to_markdown(html);
        assert!(md.contains("# Release Checklist"));
        assert!(md.contains("Ship **SlackLite** & read [docs](<https://slack.com>)."));
        assert!(md.contains("- [x] Build binary"));
        assert!(md.contains("- [ ] Smoke test"));
        assert!(md.contains("| Item | Status |"));
        assert!(md.contains("| --- | --- |"));
        assert!(md.contains("| Canvas | Done |"));
    }

    #[test]
    fn preserves_bold_links_bare_url_links_and_data_href_preceded_attrs() {
        let html = r#"<ul>
            <li>Trang chủ: <a href="http://10.1.7.150:9000/">http://10.1.7.150:9000/</a></li>
            <li><a data-href="" href="http://10.1.7.150:9000/bd"><b>BD Compare</b></a> — So sánh (<code>.xlsx</code>).</li>
            <li><b><a href="https://team.slack.com/docs/T1/F2_(v1)">Seminar: Kiến trúc &amp; DB</a></b></li>
            <li><b><lnk href="http://10.1.7.150:9000/explorer">DB Explorer</lnk></b> — Tra cứu bảng.</li>
            <li><lnk href="https://team.slack.com/docs/T1/F3"><b>Danh mục Docs PaaS</b></lnk></li>
        </ul>"#;
        let md = canvas_html_to_markdown(html);
        assert!(md.contains("[http://10.1.7.150:9000/](<http://10.1.7.150:9000/>)"));
        assert!(md.contains("[**BD Compare**](<http://10.1.7.150:9000/bd>) — So sánh (`.xlsx`)."));
        assert!(md.contains("**[Seminar: Kiến trúc & DB](<https://team.slack.com/docs/T1/F2_(v1)>)**"));
        assert!(md.contains("**[DB Explorer](<http://10.1.7.150:9000/explorer>)** — Tra cứu bảng."));
        assert!(md.contains("[**Danh mục Docs PaaS**](<https://team.slack.com/docs/T1/F3>)"));
    }
}

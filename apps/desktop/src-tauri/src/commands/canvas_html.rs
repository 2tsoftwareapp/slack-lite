mod parsing;
#[cfg(test)]
mod tests;

use parsing::{
    decode_html_entities, extract_attr, extract_link_href, looks_like_html, push_inline,
    render_link, strip_ignored_blocks,
};

/// Converts Slack Canvas (Quip) HTML into clean GFM Markdown while leaving plain Markdown untouched.
pub fn canvas_html_to_markdown(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    if !looks_like_html(trimmed) {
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
                    push_inline(
                        &mut link_text,
                        link_href.is_some(),
                        &mut cell_buf,
                        in_cell,
                        &mut out,
                        "**",
                    );
                }
                ("i" | "em", _) => {
                    push_inline(
                        &mut link_text,
                        link_href.is_some(),
                        &mut cell_buf,
                        in_cell,
                        &mut out,
                        "*",
                    );
                }
                ("s" | "del" | "strike", _) => {
                    push_inline(
                        &mut link_text,
                        link_href.is_some(),
                        &mut cell_buf,
                        in_cell,
                        &mut out,
                        "~~",
                    );
                }
                ("a" | "lnk", false) => {
                    link_href = extract_link_href(tag);
                    link_text.clear();
                }
                ("a" | "lnk", true) => {
                    let rendered = render_link(link_href.take(), &link_text);
                    if in_cell {
                        cell_buf.push_str(&rendered);
                    } else {
                        out.push_str(&rendered);
                    }
                    link_text.clear();
                }
                ("img", false) => {
                    if let Some(src) =
                        extract_attr(tag, "src").filter(|s| s.starts_with("https://"))
                    {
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
                    push_inline(
                        &mut link_text,
                        link_href.is_some(),
                        &mut cell_buf,
                        in_cell,
                        &mut out,
                        "`",
                    );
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

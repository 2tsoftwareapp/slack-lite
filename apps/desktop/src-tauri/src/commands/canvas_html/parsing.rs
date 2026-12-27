pub(super) fn looks_like_html(input: &str) -> bool {
    let lower_check = input.to_ascii_lowercase();
    [
        "<html", "<body", "<h1", "<h2", "<h3", "<p", "<div", "<ul", "<ol", "<li", "<br", "<pre",
        "<table", "<span", "<lnk", "<a ",
    ]
    .iter()
    .any(|pat| lower_check.contains(pat))
}

pub(super) fn decode_html_entities(input: &str) -> String {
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

pub(super) fn extract_attr(tag: &str, attr_name: &str) -> Option<String> {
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

pub(super) fn push_inline(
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

pub(super) fn strip_ignored_blocks(html: &str) -> String {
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

pub(super) fn extract_link_href(tag: &str) -> Option<String> {
    extract_attr(tag, "href")
        .or_else(|| extract_attr(tag, "url"))
        .or_else(|| extract_attr(tag, "data-href"))
        .or_else(|| extract_attr(tag, "data-url"))
        .map(|u| u.trim().to_string())
        .filter(|u| !u.is_empty())
}

pub(super) fn render_link(href: Option<String>, link_text: &str) -> String {
    let clean_label = link_text
        .trim()
        .replace('\n', " ")
        .replace('[', "\\[")
        .replace(']', "\\]");
    match href {
        Some(href) if !clean_label.is_empty() => {
            format!("[{clean_label}](<{href}>)")
        }
        Some(href) => format!("[{href}](<{href}>)"),
        None => clean_label,
    }
}

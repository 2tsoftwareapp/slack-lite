use std::collections::HashSet;

use serde_json::Value;

#[derive(Debug, Clone)]
pub struct CanvasCandidate {
    pub file_id: String,
    pub label: Option<String>,
    pub is_empty_hint: bool,
    pub fallback_file: Option<Value>,
}

fn extract_canvas_id_from_url(url: &str) -> Option<String> {
    let idx = url.find("/docs/")?;
    let rest = &url[idx + 6..];
    for seg in rest.split(['/', '?', '#']) {
        if seg.starts_with('F') && seg.len() >= 6 && seg.chars().all(|c| c.is_ascii_alphanumeric())
        {
            return Some(seg.to_string());
        }
    }
    None
}

fn push_unique(out: &mut Vec<CanvasCandidate>, seen: &mut HashSet<String>, cand: CanvasCandidate) {
    if seen.insert(cand.file_id.clone()) {
        out.push(cand);
    } else if let Some(existing) = out.iter_mut().find(|c| c.file_id == cand.file_id) {
        if existing.label.is_none() && cand.label.is_some() {
            existing.label = cand.label;
        }
        if existing.fallback_file.is_none() && cand.fallback_file.is_some() {
            existing.fallback_file = cand.fallback_file;
        }
        if !cand.is_empty_hint {
            existing.is_empty_hint = false;
        }
    }
}

/// Extracts ALL Canvas references from `conversations.info`:
/// custom `properties.tabs` / `properties.tabz` first (with their custom tab labels),
/// followed by `properties.canvas` (recording `is_empty`) and `properties.meeting_notes`.
pub fn extract_canvases_from_channel_info(
    info: &Value,
    out: &mut Vec<CanvasCandidate>,
    seen: &mut HashSet<String>,
) {
    // 1. Custom named canvas tabs (`tabs` / `tabz`) first so they are never shadowed by an empty default canvas.
    for ptr in ["/channel/properties/tabs", "/channel/properties/tabz"] {
        if let Some(tabs) = info.pointer(ptr).and_then(Value::as_array) {
            for tab in tabs {
                let tab_type = tab.get("type").and_then(Value::as_str).unwrap_or("");
                let is_canvas_tab = matches!(tab_type, "canvas" | "quip" | "doc" | "space");
                let candidate = tab
                    .pointer("/data/file_id")
                    .or_else(|| tab.pointer("/data/canvas_id"))
                    .or_else(|| tab.get("file_id"))
                    .or_else(|| {
                        if is_canvas_tab {
                            tab.pointer("/data/id")
                        } else {
                            None
                        }
                    })
                    .and_then(Value::as_str)
                    .map(str::trim)
                    .filter(|s| !s.is_empty());
                if let Some(found) = candidate {
                    if is_canvas_tab || found.starts_with('F') {
                        let label = tab
                            .get("label")
                            .or_else(|| tab.get("title"))
                            .or_else(|| tab.pointer("/data/title"))
                            .and_then(Value::as_str)
                            .map(str::trim)
                            .filter(|s| !s.is_empty())
                            .map(str::to_string);
                        push_unique(
                            out,
                            seen,
                            CanvasCandidate {
                                file_id: found.to_string(),
                                label,
                                is_empty_hint: false,
                                fallback_file: None,
                            },
                        );
                    }
                }
            }
        }
    }

    // 2. Default channel canvas (`properties.canvas.file_id`), respecting `is_empty`.
    if let Some(id) = info
        .pointer("/channel/properties/canvas/file_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        let is_empty_hint = info
            .pointer("/channel/properties/canvas/is_empty")
            .and_then(Value::as_bool)
            .unwrap_or(false);
        push_unique(
            out,
            seen,
            CanvasCandidate {
                file_id: id.to_string(),
                label: None,
                is_empty_hint,
                fallback_file: None,
            },
        );
    }

    // 3. Huddle / meeting notes canvas.
    if let Some(id) = info
        .pointer("/channel/properties/meeting_notes/file_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        push_unique(
            out,
            seen,
            CanvasCandidate {
                file_id: id.to_string(),
                label: Some("Meeting notes".to_string()),
                is_empty_hint: false,
                fallback_file: None,
            },
        );
    }
}

/// Extracts ALL Canvas references from `bookmarks.list`.
pub fn extract_canvases_from_bookmarks(
    resp: &Value,
    out: &mut Vec<CanvasCandidate>,
    seen: &mut HashSet<String>,
) {
    let Some(bookmarks) = resp.get("bookmarks").and_then(Value::as_array) else {
        return;
    };
    for b in bookmarks {
        let btype = b.get("type").and_then(Value::as_str).unwrap_or("");
        let label = b
            .get("title")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);

        let id = b
            .get("entity_id")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|eid| !eid.is_empty() && (btype == "canvas" || eid.starts_with('F')))
            .map(str::to_string)
            .or_else(|| {
                b.get("link")
                    .and_then(Value::as_str)
                    .and_then(extract_canvas_id_from_url)
            });

        if let Some(file_id) = id {
            push_unique(
                out,
                seen,
                CanvasCandidate {
                    file_id,
                    label,
                    is_empty_hint: false,
                    fallback_file: None,
                },
            );
        }
    }
}

pub fn is_canvas_file_object(f: &Value) -> bool {
    let filetype = f.get("filetype").and_then(Value::as_str).unwrap_or("");
    let mimetype = f.get("mimetype").and_then(Value::as_str).unwrap_or("");
    let pretty = f.get("pretty_type").and_then(Value::as_str).unwrap_or("");
    let permalink = f.get("permalink").and_then(Value::as_str).unwrap_or("");
    matches!(filetype, "quip" | "canvas" | "space" | "docs")
        || mimetype == "application/vnd.slack-docs"
        || pretty.to_ascii_lowercase().contains("canvas")
        || permalink.contains("/docs/")
}

/// Extracts ALL Canvas file objects from a `files.list` or `search.files` response.
pub fn extract_canvases_from_list(
    resp: &Value,
    out: &mut Vec<CanvasCandidate>,
    seen: &mut HashSet<String>,
) {
    let files = resp
        .get("files")
        .and_then(Value::as_array)
        .or_else(|| resp.pointer("/files/matches").and_then(Value::as_array));
    let Some(files) = files else {
        return;
    };
    for f in files {
        if !is_canvas_file_object(f) {
            continue;
        }
        let Some(file_id) = f
            .get("id")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
        else {
            continue;
        };
        let label = f
            .get("title")
            .or_else(|| f.get("name"))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        push_unique(
            out,
            seen,
            CanvasCandidate {
                file_id: file_id.to_string(),
                label,
                is_empty_hint: false,
                fallback_file: Some(f.clone()),
            },
        );
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn prioritizes_custom_named_tabs_over_empty_default_canvas_and_dedups() {
        let info = json!({
            "channel": {
                "properties": {
                    "canvas": { "file_id": "F_EMPTY_DEFAULT", "is_empty": true },
                    "tabs": [
                        { "id": "Ct1", "type": "canvas", "label": "OKY PaaS nội bộ", "data": { "file_id": "F_CUSTOM_1" } },
                        { "id": "Ct2", "type": "canvas", "label": "Runbook", "data": { "file_id": "F_CUSTOM_2" } }
                    ]
                }
            }
        });
        let mut out = Vec::new();
        let mut seen = HashSet::new();
        extract_canvases_from_channel_info(&info, &mut out, &mut seen);
        assert_eq!(out.len(), 3);
        assert_eq!(out[0].file_id, "F_CUSTOM_1");
        assert_eq!(out[0].label.as_deref(), Some("OKY PaaS nội bộ"));
        assert!(!out[0].is_empty_hint);
        assert_eq!(out[1].file_id, "F_CUSTOM_2");
        assert_eq!(out[2].file_id, "F_EMPTY_DEFAULT");
        assert!(out[2].is_empty_hint);

        let bookmarks = json!({
            "bookmarks": [
                { "type": "link", "title": "OKY PaaS nội bộ", "link": "https://acme.slack.com/docs/T012345/F_CUSTOM_1" },
                { "type": "link", "title": "Spec", "link": "https://acme.slack.com/docs/T012345/F098765" }
            ]
        });
        extract_canvases_from_bookmarks(&bookmarks, &mut out, &mut seen);
        assert_eq!(out.len(), 4);
        assert_eq!(out[3].file_id, "F098765");
        assert_eq!(out[3].label.as_deref(), Some("Spec"));
    }
}

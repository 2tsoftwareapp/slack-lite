use serde_json::Value;

use crate::slack::blocks::render_rich_text_block;

/// Renders a Slack Block Kit `table` block into a GitHub-Flavored Markdown table.
pub(super) fn render_table_block(block: &Value) -> Option<String> {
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

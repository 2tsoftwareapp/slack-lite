use super::canvas_html_to_markdown;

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

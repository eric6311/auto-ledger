from app.parsers import (
    decode_ctbc_unic_text,
    parse_anuefund_confirmation_html,
    parse_sinotrade_daily_email,
)


def test_decode_ctbc_unic_text():
    raw = "/UNIC4E2D/UNIC570B/UNIC4FE1/UNIC8A17 305,940"
    assert decode_ctbc_unic_text(raw) == "中國信託 305,940"


def test_parse_sinotrade_daily_email():
    sample = """
    永豐金證券投資日報
    庫存資料時間：2026.11.26 07:00
    台股庫存總市值 (TWD)：152,650
    未實現損益試算 (TWD)：158,355
    重點庫存市場消息：2330 台積電
    """
    parsed = parse_sinotrade_daily_email(sample)
    assert parsed is not None
    assert parsed["data_timestamp"] == "2026.11.26 07:00"
    assert parsed["market_value"] == 152650.0
    assert parsed["unrealized_pnl"] == 158355.0
    assert parsed["highlight_note"] == "2330 台積電"


def test_parse_anuefund_confirmation_html():
    html = """
    <table>
      <tr><th>基金</th><th>類型</th><th>幣別</th><th>淨值</th><th>單位數</th><th>金額</th></tr>
      <tr>
        <td>2026/11/16 (A36019) 安聯台灣智慧基金</td>
        <td>定期定額申購</td>
        <td>TWD</td>
        <td>2026/11/16 250.00</td>
        <td>40.00</td>
        <td>NT$ 10,000</td>
      </tr>
    </table>
    """
    rows = parse_anuefund_confirmation_html(html)
    assert len(rows) == 1
    assert rows[0]["fund_code"] == "A36019"
    assert rows[0]["units"] == 40.0
    assert rows[0]["amount"] == 10000.0

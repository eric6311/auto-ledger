from io import BytesIO
import re
from bs4 import BeautifulSoup
from pypdf import PdfReader


_UNIC_PATTERN = re.compile(r"/UNIC([0-9A-Fa-f]{4})")


def decode_ctbc_unic_text(text: str) -> str:
    """Convert CTBC PDF /UNICxxxx escape tokens into Unicode characters."""
    return _UNIC_PATTERN.sub(lambda m: chr(int(m.group(1), 16)), text)


def decrypt_and_extract_pdf_text(pdf_bytes: bytes, password: str) -> str:
    """Decrypt a password-protected bank statement PDF and extract text."""
    reader = PdfReader(BytesIO(pdf_bytes))
    if reader.is_encrypted:
        result = reader.decrypt(password)
        if result == 0:
            raise ValueError("Failed to decrypt PDF with provided password")
    pages = [page.extract_text() or "" for page in reader.pages]
    return decode_ctbc_unic_text("\n".join(pages))


def parse_sinotrade_daily_email(body_text: str) -> dict[str, str | float] | None:
    """Parse Sinotrade daily inventory email (永豐金證券投資日報)."""
    ts_match = re.search(r"庫存資料時間[：:]\s*([0-9./:\s]+)", body_text)
    mv_match = re.search(r"台股庫存總市值\s*(?:\(TWD\))?[：:]\s*([\d,]+(?:\.\d+)?)", body_text)
    pnl_match = re.search(r"未實現損益試算\s*(?:\(TWD\))?[：:]\s*([+-]?[\d,]+(?:\.\d+)?)", body_text)
    if not mv_match:
        return None

    highlight_match = re.search(r"重點庫存市場消息[：:]\s*([^\r\n]+)", body_text)
    return {
        "data_timestamp": ts_match.group(1).strip() if ts_match else "",
        "market_value": float(mv_match.group(1).replace(",", "")),
        "unrealized_pnl": float(pnl_match.group(1).replace(",", "")) if pnl_match else 0.0,
        "highlight_note": highlight_match.group(1).strip() if highlight_match else "",
    }


def parse_anuefund_confirmation_html(html: str) -> list[dict[str, str | float]]:
    """Parse Anuefund transaction confirmation HTML table rows."""
    soup = BeautifulSoup(html, "html.parser")
    rows: list[dict[str, str | float]] = []
    for tr in soup.select("table tr"):
        cells = [td.get_text(" ", strip=True) for td in tr.find_all(["td", "th"])]
        if len(cells) < 6 or "基金" in cells[0] and "單位數" in cells[4]:
            continue
        code_match = re.search(r"\(([A-Z0-9]+)\)", cells[0])
        if not code_match:
            continue
        try:
            units = float(cells[4].replace(",", ""))
            amount = float(re.sub(r"[^\d.-]", "", cells[5]) or "0")
        except ValueError:
            continue
        rows.append(
            {
                "fund_code": code_match.group(1),
                "tx_type": cells[1],
                "currency": cells[2],
                "nav_info": cells[3],
                "units": units,
                "amount": amount,
            }
        )
    return rows

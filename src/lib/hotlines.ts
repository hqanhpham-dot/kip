/**
 * Tổng đài chính thức của một số ngân hàng lớn. Chỉ lấy từ trang chính thức của từng ngân hàng,
 * kiểm lại ngày CHECKED_ON. Khi sửa số, sửa cả ngày kiểm và đường dẫn nguồn.
 */
export const HOTLINES_CHECKED_ON = "16 Dec 2026";
export const HOTLINES_CHECKED_ON_VI = "16/12/2026";

export interface Hotline { bank: string; display: string; tel: string; note?: string; source: string }

export const HOTLINES: Hotline[] = [
  { bank: "Vietcombank", display: "1900 54 54 13", tel: "1900545413", note: "24/7", source: "https://www.vietcombank.com.vn/en/Personal/H%E1%BB%97-tr%E1%BB%A3-247/Lien-he-Cham-soc-khach-hang" },
  { bank: "BIDV", display: "1900 9247", tel: "19009247", note: "24/7", source: "https://bidv.com.vn/vn/ca-nhan/lien-he" },
  { bank: "VietinBank", display: "1900 558 868", tel: "1900558868", source: "https://www.vietinbank.vn/en/lien-he-cham-soc-khach-hang" },
  { bank: "Agribank", display: "1900 558 818", tel: "1900558818", source: "https://www.agribank.com.vn/vn/lien-he" },
  { bank: "Techcombank", display: "1800 588 822", tel: "1800588822", source: "https://techcombank.com/en/help-support" },
  { bank: "MB", display: "1900 545 426", tel: "1900545426", source: "https://www.mbbank.com.vn/chi-tiet/tin-mb/tong-dai-chinh-thuc-va-duy-nhat-cua-mb/4297" },
  { bank: "ACB", display: "1900 54 54 86", tel: "1900545486", note: "24/7", source: "https://acb.com.vn/en/contact-us" },
  { bank: "VPBank", display: "1900 545 415", tel: "1900545415", source: "https://prime.vpbank.com.vn/info-hub/thong-bao-cac-so-dien-thoai-chinh-thuc-cua-tong-dai-vpbank" },
  { bank: "Sacombank", display: "1800 5858 88", tel: "1800585888", source: "https://www.sacombank.com.vn/en/home/contact-us.html" },
  { bank: "TPBank", display: "1900 58 58 85", tel: "1900585885", note: "24/7", source: "https://tpb.vn/tin-tuc/tin-tpbank/tpbank-trien-khai-tong-dai-cham-soc-khach-moi-19006036" },
];

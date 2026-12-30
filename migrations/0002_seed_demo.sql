-- Default Superadmin (admin / uts2026) + Optional Demo Seed for UTS Brand Affiliate D1
-- Safe to run repeatedly (INSERT OR IGNORE)

INSERT OR IGNORE INTO admin_users (username, password_hash, role, created_at)
VALUES ('admin', 'ed5d72c1959ccb2a606f1f6791e5ed88e2f444ef47a7069c1cdabb953d891d92', 'superadmin', '2026-12-30T00:00:00Z');

-- 5 Demo Members (Password for all: 123456)
INSERT OR IGNORE INTO members (
    phone_digits, phone_display, name, password_hash, referral_code,
    kyc_status, kyc_full_name, kyc_id_masked, kyc_dob, kyc_doc_name,
    bank_name, bank_account_name, bank_account_number, promptpay, created_at, updated_at
) VALUES
('0891234567', '0891234567', 'คุณนัท', 'c129a1e223c5149850b8cb31ed1440a10daf0a97bff03a7ffcca93b898b56cf3', 'UTS-4567',
 'verified', 'นายณัฐพงษ์ ใจดี', 'X-XXXX-XXXXX-45-67', '1991-05-14', 'idcard_nat_verified.jpg',
 'ธนาคารกสิกรไทย (KBANK)', 'นายณัฐพงษ์ ใจดี', '0982445671', '0891234567', '2026-12-20T09:00:00Z', '2026-12-30T09:00:00Z'),
('0916667788', '0916667788', 'คุณฟ้า สดใส', 'c129a1e223c5149850b8cb31ed1440a10daf0a97bff03a7ffcca93b898b56cf3', 'UTS-7788',
 'verified', 'นางสาวฟ้าใส สุขใจ', 'X-XXXX-XXXXX-77-88', '1994-08-22', 'idcard_fah_verified.jpg',
 'ธนาคารไทยพาณิชย์ (SCB)', 'นางสาวฟ้าใส สุขใจ', '4028817788', '0916667788', '2026-12-22T10:15:00Z', '2026-12-30T09:15:00Z'),
('0842223344', '0842223344', 'คุณเจ', 'c129a1e223c5149850b8cb31ed1440a10daf0a97bff03a7ffcca93b898b56cf3', 'UTS-3344',
 'pending', 'นายเจษฎา มั่นคง', 'X-XXXX-XXXXX-33-44', '1989-11-02', 'idcard_jay_pending.jpg',
 'ธนาคารกรุงเทพ (BBL)', 'นายเจษฎา มั่นคง', '1470933344', '0842223344', '2026-12-25T11:30:00Z', '2026-12-30T09:30:00Z'),
('0825558899', '0825558899', 'คุณแพรว', 'c129a1e223c5149850b8cb31ed1440a10daf0a97bff03a7ffcca93b898b56cf3', 'UTS-8899',
 'verified', 'นางสาวแพรวา สดใส', 'X-XXXX-XXXXX-88-99', '1993-03-19', 'idcard_praew_verified.jpg',
 'ธนาคารกรุงไทย (KTB)', 'นางสาวแพรวา สดใส', '6610458899', '0825558899', '2026-12-26T14:00:00Z', '2026-12-30T09:45:00Z'),
('0812345678', '0812345678', 'คุณสมชาย ใจดี', 'c129a1e223c5149850b8cb31ed1440a10daf0a97bff03a7ffcca93b898b56cf3', 'UTS-SOMCHAI',
 'verified', 'นายสมชาย ใจดี', 'X-XXXX-XXXXX-56-78', '1988-02-10', 'idcard_somchai_verified.jpg',
 'ธนาคารกสิกรไทย (KBANK)', 'นายสมชาย ใจดี', '0452189901', '0812345678', '2026-12-18T08:00:00Z', '2026-12-30T10:00:00Z');

INSERT OR IGNORE INTO referrers (code, name, contact, contact_digits, created_at) VALUES
('UTS-4567', 'คุณนัท', '0891234567', '0891234567', '2026-12-20T09:00:00Z'),
('UTS-7788', 'คุณฟ้า สดใส', '0916667788', '0916667788', '2026-12-22T10:15:00Z'),
('UTS-3344', 'คุณเจ', '0842223344', '0842223344', '2026-12-25T11:30:00Z'),
('UTS-8899', 'คุณแพรว', '0825558899', '0825558899', '2026-12-26T14:00:00Z'),
('UTS-SOMCHAI', 'คุณสมชาย ใจดี', '0812345678', '0812345678', '2026-12-18T08:00:00Z');

INSERT OR IGNORE INTO orders (
    order_id, product, package_name, bottles, customer_name, customer_phone, customer_address,
    payment_method, note, referral_code, referrer_name, coupon_discount_baht, referrer_commission_baht,
    self_referral_blocked, order_status, commission_status, shipping_carrier, tracking_number, tracking_url,
    points_earned, member_phone_digits, payment_verified, payment_verified_at, payout_paid_at, payout_note, created_at
) VALUES
('UTS-260001', 'ซินไบโอต้า 14 (Syn Biota 14)', 'เซตดูแลต่อเนื่อง 3 กล่อง (฿1,650)', 3, 'คุณมินตรา สุขสวัสดิ์', '0861112233', '99/12 ถ.รัชดาภิเษก ห้วยขวาง กทม. 10310',
 'โอนเงิน / PromptPay QR', '', 'UTS-4567', 'คุณนัท', 150, 300, 0, 'delivered', 'paid', 'Flash Express', 'TH0145829103A', 'https://www.flashexpress.co.th/tracking/?se=TH0145829103A',
 400, '0861112233', 1, '2026-12-22T11:00:00Z', '2026-12-25T14:30:00Z', 'โอนเข้า KBANK คุณนัทเรียบร้อย', '2026-12-22T10:30:00Z'),
('UTS-260002', 'ลูทีนคอมเพล็ก พลัส (Lutein Complex Plus)', 'เซตดูแลต่อเนื่อง 3 กล่อง (฿1,650)', 3, 'คุณธนพล ศรีสุข', '0852223344', '45/8 ถ.ลาดพร้าว วังทองหลาง กทม. 10310',
 'โอนเงิน / PromptPay QR', '', 'UTS-4567', 'คุณนัท', 150, 300, 0, 'delivered', 'approved', 'Kerry Express', 'KEX9941205812', 'https://th.kerryexpress.com/th/track/?track=KEX9941205812',
 400, '0852223344', 1, '2026-12-26T15:00:00Z', '', '', '2026-12-26T14:15:00Z'),
('UTS-260003', 'แคลซี (Calsea)', 'ทดลองทาน 1 กล่อง (฿575)', 1, 'คุณฟ้า สดใส', '0916667788', '118/4 ถ.พระราม 9 ห้วยขวาง กทม. 10310',
 'เก็บเงินปลายทาง (COD)', 'โทรก่อนส่งครับ', 'UTS-4567', 'คุณนัท', 50, 100, 0, 'shipped', 'pending', 'Flash Express', 'TH0149876543F', 'https://www.flashexpress.co.th/tracking/?se=TH0149876543F',
 120, '0916667788', 0, '', '', '', '2026-12-29T09:20:00Z'),
('UTS-260004', 'ซินไบโอต้า 14 (Syn Biota 14)', 'เซตดูแลต่อเนื่อง 3 กล่อง (฿1,650)', 3, 'คุณวิภาดา ใจเย็น', '0873334455', '22/5 ถ.สุขุมวิท วัฒนา กทม. 10110',
 'โอนเงิน / PromptPay QR', '', 'UTS-3344', 'คุณเจ', 150, 300, 0, 'delivered', 'approved', 'J&T Express', 'JT8201948812', 'https://www.jtexpress.co.th/service/track?bills=JT8201948812',
 400, '0873334455', 1, '2026-12-27T10:15:00Z', '', '', '2026-12-27T09:45:00Z'),
('UTS-260005', 'ดี-ไนท์ (Dee-Nigh)', 'ทดลองทาน 1 กล่อง (฿575)', 1, 'คุณปิยะวัฒน์ เกษมสุข', '0884445566', '77/2 ถ.งามวงศ์วาน นนทบุรี 11000',
 'โอนเงิน / PromptPay QR', '', 'UTS-3344', 'คุณเจ', 50, 100, 0, 'pending', 'pending', '', '', '',
 120, '0884445566', 0, '', '', '', '2026-12-30T08:10:00Z'),
('UTS-260006', 'เพียวคอลลาเจน ไตรเปปไทด์ (Pure Collagen Tripeptide)', 'เซตดูแลต่อเนื่อง 3 กล่อง (฿840)', 3, 'คุณอรอุมา แสงทอง', '0835556677', '12/9 ถ.นิมมานเหมินท์ เชียงใหม่ 50200',
 'โอนเงิน / PromptPay QR', '', 'UTS-SOMCHAI', 'คุณสมชาย ใจดี', 90, 210, 0, 'delivered', 'paid', 'Thailand Post EMS', 'ED442198512TH', 'https://track.thailandpost.co.th/?trackNumber=ED442198512TH',
 200, '0835556677', 1, '2026-12-24T13:10:00Z', '2026-12-26T16:00:00Z', 'โอนเข้า KBANK คุณสมชายแล้ว', '2026-12-24T12:30:00Z'),
('UTS-260007', 'ซินไบโอต้า 14 (Syn Biota 14)', 'เซตดูแลต่อเนื่อง 3 กล่อง (฿1,650)', 3, 'คุณกิตติพงษ์ รุ่งเรือง', '0896667799', '88/19 ถ.แจ้งวัฒนะ ปากเกร็ด นนทบุรี 11120',
 'โอนเงิน / PromptPay QR', '', 'UTS-8899', 'คุณแพรว', 150, 300, 0, 'delivered', 'approved', 'Flash Express', 'TH0149123456P', 'https://www.flashexpress.co.th/tracking/?se=TH0149123456P',
 400, '0896667799', 1, '2026-12-28T16:40:00Z', '', '', '2026-12-28T15:50:00Z');

INSERT OR IGNORE INTO point_transactions (id, phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at) VALUES
(1, '0891234567', 'คุณนัท', 'earn', 1200, 60.0, 'UTS-WELCOME-1', 'แต้มสะสม U-Stamp จากการสั่งซื้อและต้อนรับพาร์ทเนอร์', '2026-12-20T10:00:00Z'),
(2, '0916667788', 'คุณฟ้า สดใส', 'earn', 600, 30.0, 'UTS-WELCOME-2', 'แต้มสะสม U-Stamp จากการสั่งซื้อสินค้า UTS Brand', '2026-12-23T11:00:00Z'),
(3, '0812345678', 'คุณสมชาย ใจดี', 'earn', 1000, 50.0, 'UTS-WELCOME-3', 'แต้มสะสม U-Stamp ครบ 10 ดวงพร้อมแลกคูปอง ฿50', '2026-12-21T09:30:00Z');

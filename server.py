#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Local full-stack server for UTS Brand Sales & Referral Affiliate system.
Uses Python stdlib (http.server + sqlite3) with zero external dependencies.
"""

import base64
import csv
import hashlib
import hmac
import io
import json
import os
import re
import secrets
import sqlite3
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STORE_ID = os.environ.get("STORE_ID", "default").strip() or "default"
UPLOADS_DIR = os.environ.get("UPLOADS_DIR") or os.path.join(BASE_DIR, "uploads")
DB_PATH = os.environ.get("DB_PATH") or os.path.join(BASE_DIR, "referral_data.db")
PORT = int(os.environ.get("PORT") or 8765)

DISCOUNT_PER_BOTTLE = 100
COMMISSION_PER_BOTTLE = 100
AUTH_SALT = "synergy-pabop-2026"
DEFAULT_ADMIN_USER = "admin"
DEFAULT_ADMIN_HASH = "ed5d72c1959ccb2a606f1f6791e5ed88e2f444ef47a7069c1cdabb953d891d92"
SESSION_COOKIE = "synergy_admin_session"
MEMBER_SESSION_COOKIE = "synergy_member_session"
ADMIN_SESSION_TTL_SECONDS = 30 * 60  # 30 minutes idle timeout (OWASP Admin standard)
MEMBER_SESSION_TTL_SECONDS = 8 * 60 * 60  # 8 hours session timeout (Member standard)
DEMO_MEMBER_HASH = "c129a1e223c5149850b8cb31ed1440a10daf0a97bff03a7ffcca93b898b56cf3"


def mask_id_card(raw_id: str) -> str:
    digits = re.sub(r"\D+", "", raw_id or "")
    if len(digits) < 4:
        return ""
    return f"X-XXXX-XXXXX-{digits[-4:-2]}-{digits[-2:]}"


def mask_customer_name(name: str) -> str:
    parts = str(name or "").strip().split()
    if len(parts) <= 1:
        return parts[0] if parts else "ลูกค้า"
    surname = parts[1]
    return f"{parts[0]} {surname[:1]}***"


def hash_password(password: str) -> str:
    return hashlib.sha256(f"{AUTH_SALT}:{password}".encode("utf-8")).hexdigest()


def normalize_phone(value: str) -> str:
    return re.sub(r"\D+", "", value or "")


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().strftime("%Y-%m-%d %H:%M:%S")


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


DEFAULT_SETTINGS = {'storeId': 'uts-brand',
 'productName': 'UTS Brand — Official Health & Wellness',
 'productSubtitle': 'ผลิตภัณฑ์เสริมอาหารพัฒนาสูตรโดยทีมเภสัชกร มาตรฐานโรงงาน GHPs / HACCP',
 'topBarNote': 'บริษัท ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป จำกัด • มาตรฐาน GHPs / HACCP • เลข อย. ครบทุก '
               '14 สูตร',
 'discountPerBottle': 50,
 'commissionPerBottle': 100,
 'theme': {'themeId': 'uts_blue',
           'customPrimaryHex': '',
           'brandName': 'UTS Brand',
           'brandTagline': 'บริษัท ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป จำกัด',
           'brandLogoEmoji': 'UTS',
           'brandLogoUrl': 'assets/images/brand/uts-logo.png',
           'contactPhone': '02-934-8274',
           'contactLine': '@kwd9624f',
           'features': {'affiliate': True, 'loyalty': True, 'excelImport': True}},
 'payment': {'enableCod': True,
             'enableTransfer': True,
             'bankName': 'ธนาคารกสิกรไทย (KBANK)',
             'bankAccountName': 'บจก. ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป',
             'bankAccountNumber': '0982445671',
             'promptpayId': '0105561016872',
             'promptpayName': 'บจก. ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป',
             'customQrImage': '',
             'requireSlip': True,
             'paymentNote': 'โอนชำระผ่าน PromptPay QR แล้วแนบสลิป ระบบตรวจสอบและจัดส่งภายใน 24 ชม.',
             'slipVerify': {'enableLocalGuard': True,
                            'blockDuplicateSlip': True,
                            'provider': 'none',
                            'apiEndpoint': '',
                            'apiKey': '',
                            'branchId': '',
                            'autoApproveOnApiPass': True,
                            'checkReceiverAccount': True}},
 'linePlugin': {'enabled': True,
                'oaChat': {'enabled': True,
                           'oaId': '@kwd9624f',
                           'prefillTemplate': 'สนใจ {product} ({bundle}) จากหมวด {goal}{refPart} ขอคำแนะนำเพิ่มเติมครับ'},
                'lineLogin': {'enabled': True,
                              'channelId': '',
                              'channelSecret': '',
                              'callbackUrl': '',
                              'demoSandboxWhenNoKey': True},
                'liff': {'enabled': False, 'liffId': '', 'autoBindProfile': True},
                'messagingApi': {'enabled': False,
                                 'channelAccessToken': '',
                                 'adminTargetId': '',
                                 'notifyNewOrder': True,
                                 'notifySlipUploaded': True,
                                 'notifyShipped': True,
                                 'notifyCommissionPaid': True}},
 'categories': ['ลำไส้ & ขับถ่าย',
                'ภูมิคุ้มกัน & ฟื้นฟู',
                'ผิวพรรณ & ชะลอวัย',
                'ดวงตา & หน้าจอ',
                'กระดูก & ข้อเข่า',
                'การนอน & เฉพาะทาง'],
 'packages': [{'id': 'uts-syn-biota-14',
               'sku': 'UTS-SYN-14',
               'slug': 'syn-biota-14',
               'goalSlug': 'gut-health',
               'category': 'ลำไส้ & ขับถ่าย',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'ซินไบโอต้า 14 (Syn Biota 14)',
               'nameTh': 'ซินไบโอต้า 14',
               'nameEn': 'Syn Biota 14',
               'sub': 'ซินไบโอติกผสานโพรไบโอติก 14 สายพันธุ์ และพรีไบโอติก '
                      'ดูแลสมดุลจุลินทรีย์ในลำไส้และระบบขับถ่าย',
               'fdaNumber': '10-1-18260-5-0189',
               'keyIngredients': ['Lactobacillus 9 สายพันธุ์',
                                  'Bifidobacterium 5 สายพันธุ์',
                                  'Inulin / Prebiotic Fiber'],
               'howToTake': 'รับประทานวันละ 1–2 แคปซูล พร้อมน้ำสะอาด ก่อนอาหารหรือก่อนนอน',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ประหยัดเพิ่ม'}],
               'stock': 48,
               'minStock': 10,
               'status': 'active',
               'badge': 'ขายดีกลุ่มลำไส้',
               'image': 'assets/images/products/syn-biota-14.png',
               'poster': 'assets/images/posters/syn-biota-14.jpg'},
              {'id': 'uts-nutri-s',
               'sku': 'UTS-NTR-01',
               'slug': 'nutri-s',
               'goalSlug': 'gut-health',
               'category': 'ลำไส้ & ขับถ่าย',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 5 ซอง (100 กรัม)',
               'name': 'ไฟเบอร์ นูทรีเอส (Nutri S Fiber)',
               'nameTh': 'ไฟเบอร์ นูทรีเอส',
               'nameEn': 'Nutri S Fiber',
               'sub': 'ใยอาหารจากพืชธรรมชาติและสารสกัดผักผลไม้ ชงดื่มง่าย รสอร่อย '
                      'เพิ่มกากใยช่วยกระตุ้นการขับถ่าย',
               'fdaNumber': '10-1-18260-5-0098',
               'keyIngredients': ['Psyllium Husk',
                                  'Inulin',
                                  'Wheat Grass & Alfalfa Extract',
                                  'Apple Fiber'],
               'howToTake': 'ชง 1 ซอง กับน้ำเย็น 150–200 มล. คนให้ละลาย ดื่มวันละ 1 ซอง ก่อนนอน',
               'price': 380,
               'comparePrice': 690,
               'discountBaht': 30,
               'commissionBaht': 70,
               'pointsEarn': 80,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 690,
                                  'price': 380,
                                  'discount_baht': 30,
                                  'commission_baht': 70,
                                  'points_earn': 80},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 2070,
                                  'price': 1090,
                                  'discount_baht': 90,
                                  'commission_baht': 210,
                                  'points_earn': 260,
                                  'badge': 'คุ้มสุด'}],
               'stock': 62,
               'minStock': 10,
               'status': 'active',
               'badge': 'ชงดื่มง่าย',
               'image': 'assets/images/products/nutri-s.png',
               'poster': 'assets/images/posters/nutri-s.jpg'},
              {'id': 'uts-s-togee',
               'sku': 'UTS-STG-01',
               'slug': 's-togee',
               'goalSlug': 'gut-health',
               'category': 'ลำไส้ & ขับถ่าย',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'เอส โตจิ (S-Togee)',
               'nameTh': 'เอส โตจิ',
               'nameEn': 'S-Togee',
               'sub': 'สูตรดูแลสมดุลร่างกายและการเผาผลาญ '
                      'ผสานสารสกัดสมุนไพรธรรมชาติและไฟเบอร์คุณภาพ',
               'fdaNumber': '10-1-18260-5-0057',
               'keyIngredients': ['EstroG-100 Botanical Complex',
                                  'Prebiotic Blend',
                                  'Natural Plant Extracts'],
               'howToTake': 'รับประทานวันละ 1–2 แคปซูล พร้อมมื้ออาหารหรือตามคำแนะนำบนฉลาก',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ประหยัดเพิ่ม'}],
               'stock': 35,
               'minStock': 10,
               'status': 'active',
               'badge': '',
               'image': 'assets/images/products/s-togee.png',
               'poster': 'assets/images/posters/s-togee.jpg'},
              {'id': 'uts-larch',
               'sku': 'UTS-LRC-01',
               'slug': 'larch-arabinogalactan',
               'goalSlug': 'immunity',
               'category': 'ภูมิคุ้มกัน & ฟื้นฟู',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'ลาร์ซ อะราบิโนกาแล็คแทน (Larch Arabinogalactan)',
               'nameTh': 'ลาร์ซ อะราบิโนกาแล็คแทน',
               'nameEn': 'Larch Arabinogalactan',
               'sub': 'สารสกัดจากต้นลาร์ซธรรมชาติ (Larch Arabinogalactan) '
                      'โภชนาการดูแลสมดุลภูมิคุ้มกันและลำไส้เล็ก',
               'fdaNumber': '10-1-18260-5-0194',
               'keyIngredients': ['Larch Arabinogalactan', 'Prebiotic Polysaccharide'],
               'howToTake': 'รับประทานวันละ 1–2 แคปซูล พร้อมน้ำสะอาด',
               'price': 565,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 565,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1620,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 390,
                                  'badge': 'แนะนำ'}],
               'stock': 40,
               'minStock': 10,
               'status': 'active',
               'badge': 'สูตรเด่นภูมิคุ้มกัน',
               'image': 'assets/images/products/larch-arabinogalactan.png',
               'poster': 'assets/images/posters/larch-arabinogalactan.jpg'},
              {'id': 'uts-cosa',
               'sku': 'UTS-COS-01',
               'slug': 'cosa',
               'goalSlug': 'immunity',
               'category': 'ภูมิคุ้มกัน & ฟื้นฟู',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'โคซา (Cosa)',
               'nameTh': 'โคซา',
               'nameEn': 'Cosa',
               'sub': 'ผสานสารสกัดสมุนไพรและวิตามินสำคัญ '
                      'เสริมโภชนาการดูแลความสดชื่นและการฟื้นฟูร่างกายประจำวัน',
               'fdaNumber': '10-1-18260-5-0124',
               'keyIngredients': ['Cordyceps Extract',
                                  'Plu Kaow Extract',
                                  'Beta-Glucan',
                                  'Vitamin C & Zinc'],
               'howToTake': 'รับประทานวันละ 1–2 แคปซูล หลังอาหาร',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ประหยัดเพิ่ม'}],
               'stock': 44,
               'minStock': 10,
               'status': 'active',
               'badge': '',
               'image': 'assets/images/products/cosa.png',
               'poster': 'assets/images/posters/cosa.jpg'},
              {'id': 'uts-as-capsule',
               'sku': 'UTS-ASC-01',
               'slug': 'as-capsule',
               'goalSlug': 'immunity',
               'category': 'ภูมิคุ้มกัน & ฟื้นฟู',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'แอส แคปซูล (As Capsule)',
               'nameTh': 'แอส แคปซูล',
               'nameEn': 'As Capsule',
               'sub': 'ผลิตภัณฑ์เสริมอาหารสูตรดูแลความกระฉับกระเฉงและโภชนาการประจำวัน '
                      'พัฒนาสูตรโดยทีมเภสัชกร',
               'fdaNumber': '10-1-18260-5-0034',
               'keyIngredients': ['Botanical Extract Complex',
                                  'Antioxidant Blend',
                                  'Essential Micronutrients'],
               'howToTake': 'รับประทานวันละ 1 แคปซูล พร้อมน้ำสะอาด',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ประหยัดเพิ่ม'}],
               'stock': 28,
               'minStock': 10,
               'status': 'active',
               'badge': '',
               'image': 'assets/images/products/as-capsule.png',
               'poster': ''},
              {'id': 'uts-pure-collagen',
               'sku': 'UTS-COL-01',
               'slug': 'pure-collagen-tripeptide',
               'goalSlug': 'skin-collagen',
               'category': 'ผิวพรรณ & ชะลอวัย',
               'bottles': 1,
               'unitLabel': '1 กระปุก • 60,000 มก.',
               'name': 'เพียวคอลลาเจน ไตรเปปไทด์ (Pure Collagen Tripeptide)',
               'nameTh': 'เพียวคอลลาเจน ไตรเปปไทด์',
               'nameEn': 'Pure Collagen Tripeptide',
               'sub': 'คอลลาเจนไตรเปปไทด์บริสุทธิ์ 100% โมเลกุลขนาดเล็ก ละลายง่าย ไม่คาว '
                      'ดูแลผิวพรรณ ผม เล็บ และข้อต่อ',
               'fdaNumber': '10-1-18260-5-0073',
               'keyIngredients': ['Fish Collagen Tripeptide 100% (60,000 mg)',
                                  'ไม่เติมน้ำตาล',
                                  'ไม่เจือสีสังเคราะห์'],
               'howToTake': 'ตักวันละ 1–2 ช้อนตวง ผสมในน้ำเปล่า กาแฟ หรือเครื่องดื่มที่ชอบ',
               'price': 290,
               'comparePrice': 590,
               'discountBaht': 25,
               'commissionBaht': 55,
               'pointsEarn': 60,
               'bundleOptions': [{'label': '1 กระปุก (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 590,
                                  'price': 290,
                                  'discount_baht': 25,
                                  'commission_baht': 55,
                                  'points_earn': 60},
                                 {'label': 'เซต 3 กระปุก (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 1770,
                                  'price': 840,
                                  'discount_baht': 75,
                                  'commission_baht': 165,
                                  'points_earn': 200,
                                  'badge': 'ขายดีสุด'}],
               'stock': 75,
               'minStock': 12,
               'status': 'active',
               'badge': 'คอลลาเจนเพียว 100%',
               'image': 'assets/images/products/pure-collagen-tripeptide.png',
               'poster': 'assets/images/posters/pure-collagen-tripeptide.jpg'},
              {'id': 'uts-majika',
               'sku': 'UTS-MJK-01',
               'slug': 'majika',
               'goalSlug': 'skin-collagen',
               'category': 'ผิวพรรณ & ชะลอวัย',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'เมจิก้า (Majika)',
               'nameTh': 'เมจิก้า',
               'nameEn': 'Majika',
               'sub': 'สูตรดูแลผิวออร่าจากภายใน ผสานแอล-กลูตาไธโอน สารสกัดเมล็ดองุ่น แอล-ซิสเทอีน '
                      'และวิตามินซี',
               'fdaNumber': '10-1-18260-5-0051',
               'keyIngredients': ['L-Glutathione',
                                  'L-Cysteine',
                                  'Grape Seed Extract',
                                  'Vitamin C & E'],
               'howToTake': 'รับประทานวันละ 1–2 แคปซูล ก่อนนอนหรือท้องว่าง',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ประหยัดเพิ่ม'}],
               'stock': 38,
               'minStock': 10,
               'status': 'active',
               'badge': 'ดูแลผิวออร่า',
               'image': 'assets/images/products/majika.png',
               'poster': 'assets/images/posters/majika.jpg'},
              {'id': 'uts-rosehip',
               'sku': 'UTS-RSH-01',
               'slug': 'rosehip-extract-plus',
               'goalSlug': 'skin-collagen',
               'category': 'ผิวพรรณ & ชะลอวัย',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'โรสฮิปเอ็กซ์แทรค พลัส (Rosehip Extract Plus)',
               'nameTh': 'โรสฮิปเอ็กซ์แทรค พลัส',
               'nameEn': 'Rosehip Extract Plus',
               'sub': 'สารสกัดผลกุหลาบป่า (Rosehip) แหล่งวิตามินซีธรรมชาติและสารต้านอนุมูลอิสระ '
                      'ดูแลผิวและภูมิคุ้มกันทุกวัน',
               'fdaNumber': '10-1-18260-5-0037',
               'keyIngredients': ['Rosehip Extract',
                                  'Beta-Glucan',
                                  'Natural Vitamin C',
                                  'Citrus Bioflavonoids'],
               'howToTake': 'รับประทานวันละ 1–2 แคปซูล พร้อมมื้ออาหาร',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ประหยัดเพิ่ม'}],
               'stock': 42,
               'minStock': 10,
               'status': 'active',
               'badge': '',
               'image': 'assets/images/products/rosehip-extract-plus.png',
               'poster': 'assets/images/posters/rosehip-extract-plus.jpg'},
              {'id': 'uts-apple-x',
               'sku': 'UTS-APX-01',
               'slug': 'apple-x',
               'goalSlug': 'skin-collagen',
               'category': 'ผิวพรรณ & ชะลอวัย',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'แอปเปิล เอ็กซ์ (Apple-X)',
               'nameTh': 'แอปเปิล เอ็กซ์',
               'nameEn': 'Apple-X',
               'sub': 'สารสกัดจากแอปเปิลสายพันธุ์พิเศษ อุดมด้วยโพลีฟีนอล '
                      'ดูแลความสดใสอ่อนเยาว์จากภายในสู่ภายนอก',
               'fdaNumber': '10-1-18260-5-0185',
               'keyIngredients': ['Apple Extract (Polyphenols)',
                                  'Antioxidant Phytonutrients',
                                  'Vitamin Complex'],
               'howToTake': 'รับประทานวันละ 1 แคปซูล หลังอาหารเช้า',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ประหยัดเพิ่ม'}],
               'stock': 30,
               'minStock': 10,
               'status': 'active',
               'badge': '',
               'image': 'assets/images/products/apple-x.png',
               'poster': 'assets/images/posters/apple-x.jpg'},
              {'id': 'uts-lutein',
               'sku': 'UTS-LTN-01',
               'slug': 'lutein-complex-plus',
               'goalSlug': 'eye-care',
               'category': 'ดวงตา & หน้าจอ',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'ลูทีนคอมเพล็ก พลัส (Lutein Complex Plus)',
               'nameTh': 'ลูทีนคอมเพล็ก พลัส',
               'nameEn': 'Lutein Complex Plus',
               'sub': 'ดูแลดวงตาสำหรับผู้ทำงานหน้าจอคอมพิวเตอร์และมือถือ ผสานลูทีน ซีแซนทีน '
                      'และสารสกัดบิลเบอร์รี',
               'fdaNumber': '10-1-18260-5-0033',
               'keyIngredients': ['Marigold Extract (Lutein & Zeaxanthin)',
                                  'Bilberry Extract',
                                  'Vitamin A & E'],
               'howToTake': 'รับประทานวันละ 1 แคปซูล หลังอาหารเช้า',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ยอดนิยม'}],
               'stock': 54,
               'minStock': 10,
               'status': 'active',
               'badge': 'ขายดีกลุ่มดวงตา',
               'image': 'assets/images/products/lutein-complex-plus.png',
               'poster': 'assets/images/posters/lutein-complex-plus.jpg'},
              {'id': 'uts-calsea',
               'sku': 'UTS-CLS-01',
               'slug': 'calsea',
               'goalSlug': 'bone-joint',
               'category': 'กระดูก & ข้อเข่า',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'แคลซี (Calsea)',
               'nameTh': 'แคลซี',
               'nameEn': 'Calsea',
               'sub': 'แคลเซียมจากสาหร่ายทะเลสีแดง (Aquamin) ผสานคอลลาเจนไทป์ทู และวิตามินดี 3 '
                      'ดูแลโภชนาการกระดูกและข้อ',
               'fdaNumber': '10-1-18260-5-0031',
               'keyIngredients': ['Aquamin Red Algae Calcium',
                                  'Undenatured Collagen Type II (UC-II)',
                                  'Vitamin D3 & K2'],
               'howToTake': 'รับประทานวันละ 1–2 แคปซูล หลังอาหาร',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ประหยัดเพิ่ม'}],
               'stock': 46,
               'minStock': 10,
               'status': 'active',
               'badge': 'Aquamin + UC-II',
               'image': 'assets/images/products/calsea.png',
               'poster': 'assets/images/posters/calsea.jpg'},
              {'id': 'uts-dee-nigh',
               'sku': 'UTS-DNG-01',
               'slug': 'dee-nigh',
               'goalSlug': 'sleep-balance',
               'category': 'การนอน & เฉพาะทาง',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'ดีไนท์ (Dee-Nigh)',
               'nameTh': 'ดีไนท์',
               'nameEn': 'Dee-Nigh',
               'sub': 'โภชนาการเพื่อการพักผ่อนยามค่ำคืน ผสานกาบา (GABA), แอล-ธีอะนีน '
                      'และสารสกัดคาโมมายล์ ตื่นมาสดชื่น',
               'fdaNumber': '10-1-18260-5-0168',
               'keyIngredients': ['PharmaGABA',
                                  'L-Theanine',
                                  'Chamomile Extract',
                                  'Tart Cherry Extract'],
               'howToTake': 'รับประทานวันละ 1–2 แคปซูล ก่อนนอน 30–60 นาที',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ประหยัดเพิ่ม'}],
               'stock': 50,
               'minStock': 10,
               'status': 'active',
               'badge': 'พักผ่อนสบาย',
               'image': 'assets/images/products/dee-nigh.png',
               'poster': 'assets/images/posters/dee-nigh.jpg'},
              {'id': 'uts-insupo',
               'sku': 'UTS-ISP-01',
               'slug': 'uts-insupo',
               'goalSlug': 'sleep-balance',
               'category': 'การนอน & เฉพาะทาง',
               'bottles': 1,
               'unitLabel': '1 กล่อง • 30 แคปซูล',
               'name': 'ยูทีเอส อินซูโป (UTS Insupo)',
               'nameTh': 'ยูทีเอส อินซูโป',
               'nameEn': 'UTS Insupo',
               'sub': 'ผสานสารสกัดมะระขี้นกและอบเชย '
                      'เสริมโภชนาการสำหรับผู้ที่ใส่ใจการควบคุมอาหารและสมดุลร่างกายประจำวัน',
               'fdaNumber': '10-1-18260-5-0015',
               'keyIngredients': ['Bitter Melon Extract (มะระขี้นก)',
                                  'Cinnamon Extract',
                                  'Gymnema Extract',
                                  'Chromium'],
               'howToTake': 'รับประทานวันละ 1–2 แคปซูล ก่อนอาหาร '
                            '(ผู้มีโรคประจำตัวควรปรึกษาแพทย์/เภสัชกร)',
               'price': 575,
               'comparePrice': 1250,
               'discountBaht': 50,
               'commissionBaht': 100,
               'pointsEarn': 120,
               'bundleOptions': [{'label': '1 กล่อง (ทดลอง)',
                                  'qty': 1,
                                  'retail_price': 1250,
                                  'price': 575,
                                  'discount_baht': 50,
                                  'commission_baht': 100,
                                  'points_earn': 120},
                                 {'label': 'เซต 3 กล่อง (คุ้มสุด)',
                                  'qty': 3,
                                  'retail_price': 3750,
                                  'price': 1650,
                                  'discount_baht': 150,
                                  'commission_baht': 300,
                                  'points_earn': 400,
                                  'badge': 'ดูแลต่อเนื่อง'}],
               'stock': 36,
               'minStock': 10,
               'status': 'active',
               'badge': 'สูตรเฉพาะทาง',
               'image': 'assets/images/products/uts-insupo.png',
               'poster': 'assets/images/posters/uts-insupo.jpg'}]}


POINTS_PER_BAHT = 20  # มาตรฐาน 20 แต้ม = 1 บาท (รองรับแลกพอยต์พาร์ตเนอร์ในอนาคต)
STAMP_UNIT_POINTS = 100  # 1 ดวงแสตมป์ = 100 แต้ม (10 ดวง = 1,000 แต้ม = คูปอง ฿50)
STAMP_TARGET = 10


def _enrich_product_item(p, idx, default_cats):
    fallback_imgs = ["assets/images/products/syn-biota-14.png", "assets/images/products/lutein-complex-plus.png", "assets/images/products/calsea.png", "assets/images/products/pure-collagen-tripeptide.png", "assets/images/products/dee-nigh.png"]
    bottles = max(1, int(p.get("bottles") or 1))
    price = max(0, int(p.get("price") or 0))
    compare_price = max(0, int(p.get("comparePrice") or 0))
    discount_baht = max(0, int(p.get("discountBaht") if p.get("discountBaht") is not None else bottles * DISCOUNT_PER_BOTTLE))
    commission_baht = max(0, int(p.get("commissionBaht") if p.get("commissionBaht") is not None else bottles * COMMISSION_PER_BOTTLE))
    default_pts = max(0, round((price * 0.01) * POINTS_PER_BAHT / 10) * 10) if price > 0 else 0
    points_earn = max(0, int(p.get("pointsEarn") if p.get("pointsEarn") is not None else default_pts))
    stock = max(0, int(p.get("stock") if p.get("stock") is not None else 50))
    min_stock = max(0, int(p.get("minStock") if p.get("minStock") is not None else 10))
    status = str(p.get("status") or "active").strip()
    if status not in ("active", "hidden"):
        status = "active"
    cat = str(p.get("category") or "").strip()
    if not cat:
        cat = default_cats[1] if (bottles >= 3 or "ของขวัญ" in str(p.get("name") or "")) else default_cats[0]
    sku = str(p.get("sku") or f"SYN-PRD-{idx + 1:02d}").strip().upper()
    image = str(p.get("image") or "").strip() or fallback_imgs[idx % len(fallback_imgs)]
    return {
        "id": str(p.get("id") or f"pkg-{idx + 1}"),
        "sku": sku,
        "category": cat,
        "bottles": bottles,
        "unitLabel": str(p.get("unitLabel") or f"{bottles} กล่อง").strip(),
        "name": str(p.get("name") or f"สินค้า #{idx + 1}").strip(),
        "sub": str(p.get("sub") or "").strip(),
        "price": price,
        "comparePrice": compare_price,
        "discountBaht": discount_baht,
        "commissionBaht": commission_baht,
        "pointsEarn": points_earn,
        "stock": stock,
        "minStock": min_stock,
        "status": status,
        "badge": str(p.get("badge") or "").strip(),
        "image": image,
    }


def load_settings(conn=None):
    own_conn = conn is None
    if own_conn:
        conn = get_db()
    row = conn.execute("SELECT value_json FROM settings WHERE key = 'product_settings'").fetchone()
    if own_conn:
        conn.close()
    if not row:
        return json.loads(json.dumps(DEFAULT_SETTINGS))
    try:
        saved = json.loads(row["value_json"])
        merged = json.loads(json.dumps(DEFAULT_SETTINGS))
        merged.update(saved)
        cur_pay = dict(DEFAULT_SETTINGS["payment"])
        if isinstance(saved.get("payment"), dict):
            cur_pay.update(saved["payment"])
        cur_sv = dict(DEFAULT_SETTINGS["payment"]["slipVerify"])
        if isinstance(cur_pay.get("slipVerify"), dict):
            cur_sv.update(cur_pay["slipVerify"])
        cur_pay["slipVerify"] = cur_sv
        merged["payment"] = cur_pay
        cur_lp = json.loads(json.dumps(DEFAULT_SETTINGS["linePlugin"]))
        if isinstance(saved.get("linePlugin"), dict):
            in_lp = saved["linePlugin"]
            if "enabled" in in_lp:
                cur_lp["enabled"] = bool(in_lp["enabled"])
            for mod_key in ("oaChat", "lineLogin", "liff", "messagingApi"):
                if isinstance(in_lp.get(mod_key), dict):
                    cur_lp[mod_key].update(in_lp[mod_key])
        merged["linePlugin"] = cur_lp
        cats = [str(c).strip() for c in (merged.get("categories") or []) if str(c).strip()]
        if not cats:
            cats = list(DEFAULT_SETTINGS["categories"])
        merged["categories"] = cats
        raw_pkgs = merged.get("packages") or []
        merged["packages"] = [_enrich_product_item(p, i, cats) for i, p in enumerate(raw_pkgs)]
        return merged
    except Exception:
        return json.loads(json.dumps(DEFAULT_SETTINGS))


def init_db():
    conn = get_db()
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS admin_users (
            username TEXT PRIMARY KEY,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'superadmin',
            created_at TEXT NOT NULL,
            last_login_at TEXT
        );

        CREATE TABLE IF NOT EXISTS admin_sessions (
            token TEXT PRIMARY KEY,
            username TEXT NOT NULL,
            expires_at REAL NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS members (
            phone_digits TEXT PRIMARY KEY,
            phone_display TEXT NOT NULL,
            name TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            referral_code TEXT NOT NULL,
            kyc_status TEXT NOT NULL DEFAULT 'unverified',
            kyc_full_name TEXT DEFAULT '',
            kyc_id_masked TEXT DEFAULT '',
            kyc_dob TEXT DEFAULT '',
            kyc_doc_name TEXT DEFAULT '',
            bank_name TEXT DEFAULT '',
            bank_account_name TEXT DEFAULT '',
            bank_account_number TEXT DEFAULT '',
            promptpay TEXT DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS member_sessions (
            token TEXT PRIMARY KEY,
            phone_digits TEXT NOT NULL,
            expires_at REAL NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS referrers (
            code TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            contact TEXT NOT NULL,
            contact_digits TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS clicks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            referral_code TEXT NOT NULL,
            referrer_name TEXT,
            source TEXT DEFAULT 'link',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS orders (
            order_id TEXT PRIMARY KEY,
            product TEXT NOT NULL,
            package_name TEXT NOT NULL,
            bottles INTEGER NOT NULL,
            customer_name TEXT NOT NULL,
            customer_phone TEXT NOT NULL,
            customer_address TEXT NOT NULL,
            payment_method TEXT NOT NULL,
            note TEXT DEFAULT '',
            referral_code TEXT,
            referrer_name TEXT,
            coupon_discount_baht INTEGER NOT NULL DEFAULT 0,
            referrer_commission_baht INTEGER NOT NULL DEFAULT 0,
            self_referral_blocked INTEGER NOT NULL DEFAULT 0,
            order_status TEXT NOT NULL DEFAULT 'pending',
            commission_status TEXT NOT NULL DEFAULT 'none',
            shipping_carrier TEXT DEFAULT '',
            tracking_number TEXT DEFAULT '',
            tracking_url TEXT DEFAULT '',
            points_earned INTEGER NOT NULL DEFAULT 0,
            voucher_code_used TEXT DEFAULT '',
            points_discount_baht INTEGER NOT NULL DEFAULT 0,
            member_phone_digits TEXT DEFAULT '',
            payment_slip_data TEXT DEFAULT '',
            payment_slip_name TEXT DEFAULT '',
            payment_verified INTEGER NOT NULL DEFAULT 0,
            payment_verified_at TEXT DEFAULT '',
            slip_sha256 TEXT DEFAULT '',
            slip_qr_payload TEXT DEFAULT '',
            slip_trans_ref TEXT DEFAULT '',
            slip_sending_bank TEXT DEFAULT '',
            slip_risk_level TEXT DEFAULT '',
            slip_risk_flags TEXT DEFAULT '[]',
            slip_duplicate_of TEXT DEFAULT '',
            slip_api_status TEXT DEFAULT '',
            slip_api_detail TEXT DEFAULT '',
            payout_slip_data TEXT DEFAULT '',
            payout_slip_name TEXT DEFAULT '',
            payout_paid_at TEXT DEFAULT '',
            payout_note TEXT DEFAULT '',
            payout_failed_reason TEXT DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS point_transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            phone_digits TEXT NOT NULL,
            member_name TEXT DEFAULT '',
            tx_type TEXT NOT NULL,
            points INTEGER NOT NULL,
            baht_value REAL NOT NULL DEFAULT 0,
            ref_id TEXT DEFAULT '',
            note TEXT DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS member_vouchers (
            voucher_code TEXT PRIMARY KEY,
            phone_digits TEXT NOT NULL,
            member_name TEXT DEFAULT '',
            title TEXT NOT NULL,
            points_cost INTEGER NOT NULL,
            discount_baht INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'active',
            used_order_id TEXT DEFAULT '',
            created_at TEXT NOT NULL,
            used_at TEXT DEFAULT ''
        );
        """
    )
    # Safe migration for existing databases created before shipping/points fields existed
    existing_cols = {r[1] for r in cur.execute("PRAGMA table_info(orders)").fetchall()}
    for col_name in (
        "shipping_carrier", "tracking_number", "tracking_url", "voucher_code_used",
        "member_phone_digits", "payment_slip_data", "payment_slip_name", "payment_verified_at",
        "slip_sha256", "slip_qr_payload", "slip_trans_ref", "slip_sending_bank",
        "slip_risk_level", "slip_risk_flags", "slip_duplicate_of", "slip_api_status", "slip_api_detail",
        "payout_slip_data", "payout_slip_name", "payout_paid_at", "payout_note", "payout_failed_reason",
    ):
        if col_name not in existing_cols:
            cur.execute(f"ALTER TABLE orders ADD COLUMN {col_name} TEXT DEFAULT ''")
    for col_name in ("points_earned", "points_discount_baht", "payment_verified"):
        if col_name not in existing_cols:
            cur.execute(f"ALTER TABLE orders ADD COLUMN {col_name} INTEGER NOT NULL DEFAULT 0")

    cur.execute(
        """
        INSERT OR IGNORE INTO admin_users (username, password_hash, role, created_at)
        VALUES (?, ?, 'superadmin', ?)
        """,
        (DEFAULT_ADMIN_USER, DEFAULT_ADMIN_HASH, now_iso()),
    )
    # Seed demo member accounts matching UAT personas (password: 123456)
    seed_members = [
        ("0891234567", "0891234567", "คุณนัท", DEMO_MEMBER_HASH, "UTS-4567", "verified", "นายณัฐพล สุขเจริญ", "X-XXXX-XXXXX-45-67", "1991-05-14", "id-card-nut.jpg", "ธนาคารกสิกรไทย (KBANK)", "นายณัฐพล สุขเจริญ", "0982445671", "0891234567"),
        ("0842223344", "0842223344", "คุณเจ", DEMO_MEMBER_HASH, "UTS-3344", "pending", "นายเจษฎา ใจดี", "X-XXXX-XXXXX-33-44", "1994-08-22", "id-card-jay.jpg", "ธนาคารไทยพาณิชย์ (SCB)", "นายเจษฎา ใจดี", "4028112234", "0842223344"),
        ("0825558899", "0825558899", "คุณแพรว", DEMO_MEMBER_HASH, "UTS-8899", "unverified", "", "", "", "", "", "", "", ""),
        ("0916667788", "0916667788", "คุณฟ้า สดใส", DEMO_MEMBER_HASH, "UTS-7788", "unverified", "", "", "", "", "", "", "", ""),
    ]
    ts = now_iso()
    for m in seed_members:
        cur.execute(
            """
            INSERT OR IGNORE INTO members (
                phone_digits, phone_display, name, password_hash, referral_code,
                kyc_status, kyc_full_name, kyc_id_masked, kyc_dob, kyc_doc_name,
                bank_name, bank_account_name, bank_account_number, promptpay,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (*m, ts, ts),
        )


    # Sync seed demo referrers, clicks, and 10 UTS Brand sample orders once when orders table is empty
    cur.execute(
        """
        INSERT OR IGNORE INTO members (
            phone_digits, phone_display, name, password_hash, referral_code,
            kyc_status, kyc_full_name, kyc_id_masked, kyc_dob, kyc_doc_name,
            bank_name, bank_account_name, bank_account_number, promptpay,
            created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        ("0812345678", "0812345678", "คุณสมชาย ใจดี", DEMO_MEMBER_HASH, "UTS-SOMCHAI", "verified", "นายสมชาย ใจดี", "X-XXXX-XXXXX-56-78", "1990-04-10", "id-card-somchai.jpg", "ธนาคารกสิกรไทย (KBANK)", "นายสมชาย ใจดี", "0812345678", "0812345678", ts, ts),
    )
    seed_refs = [
        ("UTS-4567", "คุณนัท", "0891234567", "0891234567", "2026-12-28 16:20:00"),
        ("UTS-7788", "คุณฟ้า สดใส", "0916667788", "0916667788", "2026-12-28 18:11:45"),
        ("UTS-3344", "คุณเจ", "0842223344", "0842223344", "2026-12-28 18:10:00"),
        ("UTS-8899", "คุณแพรว", "0825558899", "0825558899", "2026-12-28 16:21:00"),
        ("UTS-SOMCHAI", "คุณสมชาย ใจดี", "0812345678", "0812345678", "2026-12-28 21:34:23"),
    ]
    for r in seed_refs:
        cur.execute("INSERT OR IGNORE INTO referrers (code, name, contact, contact_digits, created_at) VALUES (?, ?, ?, ?, ?)", r)

    ord_count = cur.execute("SELECT COUNT(*) FROM orders").fetchone()[0]
    if ord_count == 0:
        seed_clicks = [
            ("UTS-4567", "คุณนัท", "goal_gut-health", "2026-12-29 10:22:00"),
            ("UTS-4567", "คุณนัท", "goal_eye-care", "2026-12-29 11:15:00"),
            ("UTS-4567", "คุณนัท", "line_voucher", "2026-12-29 14:40:00"),
            ("UTS-3344", "คุณเจ", "goal_immunity", "2026-12-29 15:10:00"),
            ("UTS-3344", "คุณเจ", "url_visit", "2026-12-29 16:05:00"),
            ("UTS-8899", "คุณแพรว", "goal_skin-collagen", "2026-12-29 17:30:00"),
            ("UTS-SOMCHAI", "คุณสมชาย ใจดี", "url_visit", "2026-12-30 09:20:00"),
        ]
        for ck in seed_clicks:
            cur.execute("INSERT INTO clicks (referral_code, referrer_name, source, created_at) VALUES (?, ?, ?, ?)", ck)

        seed_orders = [
            ("ORD-UTS101", "ซินไบโอต้า 14 (Syn Biota 14)", "ซินไบโอต้า 14 • เซต 3 กล่อง (คุ้มสุด) • ฿1,650", 3, "คุณต้น พลังบวก", "0867771122", "88/9 นิมมานเหมินท์ เมือง เชียงใหม่ 50200", "โอนผ่าน PromptPay QR", "ดูแลลำไส้ทั้งครอบครัว", "UTS-4567", "คุณนัท", 150, 300, 0, "delivered", "paid", "Flash Express", "TH0148293011A", "https://www.flashexpress.co.th/fle/tracking?se=TH0148293011A", 400, "0867771122", 1, "2026-12-28 17:05:00", "2026-12-29 18:30:00", "โอนเข้าบัญชี KBANK คุณนัท เรียบร้อย", "2026-12-28 16:23:18"),
            ("ORD-UTS102", "ลูทีนคอมเพล็ก พลัส (Lutein Complex Plus)", "ลูทีนคอมเพล็ก พลัส • เซต 3 กล่อง (คุ้มสุด) • ฿1,650", 3, "คุณบีม สุขใจ", "0812345678", "123/4 สุขุมวิท 55 วัฒนา กรุงเทพฯ 10110", "เก็บเงินปลายทาง (COD)", "ทำงานหน้าจอทุกวัน", "UTS-4567", "คุณนัท", 150, 300, 0, "delivered", "approved", "J&T Express", "828910442211", "https://www.jtexpress.co.th/service/track?bills=828910442211", 400, "0812345678", 1, "", "", "", "2026-12-29 10:22:08"),
            ("ORD-UTS103", "แคลซี (Calsea)", "แคลซี • 1 กล่อง (ทดลอง) • ฿575", 1, "คุณโอ๊ต ฟิตเนส", "0889992211", "99/3 รัชดาภิเษก ดินแดง กรุงเทพฯ 10400", "โอนผ่าน PromptPay QR", "ส่งหลัง 17.00 น.", "UTS-4567", "คุณนัท", 50, 100, 0, "shipped", "pending", "SPX Express", "SPXTH0499182736", "https://spx.co.th/track?SPXTH0499182736", 120, "0889992211", 1, "2026-12-29 14:10:00", "", "", "2026-12-29 13:45:00"),
            ("ORD-UTS104", "ซินไบโอต้า 14 (Syn Biota 14)", "ซินไบโอต้า 14 • 1 กล่อง (ทดลอง) • ฿575", 1, "คุณฟ้า สดใส", "0916667788", "15/8 หาดใหญ่ สงขลา 90110", "เก็บเงินปลายทาง (COD)", "", "UTS-3344", "คุณเจ", 50, 100, 0, "shipped", "pending", "Flash Express", "TH0199887766Z", "https://www.flashexpress.co.th/fle/tracking?se=TH0199887766Z", 120, "0916667788", 0, "", "", "", "2026-12-29 18:11:45"),
            ("ORD-UTS105", "ลาร์ซ อะราบิโนกาแล็คแทน (Larch Arabinogalactan)", "ลาร์ซ อะราบิโนกาแล็คแทน • เซต 3 กล่อง (คุ้มสุด) • ฿1,620", 3, "คุณเอ็ม รักสุขภาพ", "0834445566", "210 ถ.มิตรภาพ เมือง ขอนแก่น 40000", "โอนผ่าน PromptPay QR", "ซื้อให้คุณแม่ด้วย", "UTS-3344", "คุณเจ", 150, 300, 0, "delivered", "approved", "J&T Express", "828911223344", "https://www.jtexpress.co.th/service/track?bills=828911223344", 390, "0834445566", 1, "2026-12-29 12:30:00", "", "", "2026-12-29 11:25:00"),
            ("ORD-UTS106", "เพียวคอลลาเจน ไตรเปปไทด์ (Pure Collagen Tripeptide)", "เพียวคอลลาเจน ไตรเปปไทด์ • เซต 3 กระปุก (คุ้มสุด) • ฿840", 3, "คุณฟ้า สดใส", "0916667788", "15/8 หาดใหญ่ สงขลา 90110", "โอนผ่าน PromptPay QR", "", None, None, 0, 0, 0, "delivered", "none", "Flash Express", "TH0199001122A", "https://www.flashexpress.co.th/fle/tracking?se=TH0199001122A", 200, "0916667788", 1, "2026-12-28 19:20:00", "", "", "2026-12-28 19:00:00"),
            ("ORD-UTS107", "ดีไนท์ (Dee-Nigh)", "ดีไนท์ • เซต 3 กล่อง (คุ้มสุด) • ฿1,650", 3, "คุณนัท (ทดสอบซื้อใช้โค้ดตัวเอง)", "0891234567", "55/1 ลาดพร้าว กรุงเทพฯ 10230", "เก็บเงินปลายทาง (COD)", "", "UTS-4567", "คุณนัท", 0, 0, 1, "pending", "blocked_self_ref", "", "", "", 400, "0891234567", 0, "", "", "", "2026-12-29 16:26:10"),
            ("ORD-UTS108", "เมจิก้า (Majika)", "เมจิก้า • เซต 3 กล่อง (คุ้มสุด) • ฿1,650", 3, "คุณพลอย ใจเย็น", "0871112233", "77/12 อารีย์ พญาไท กรุงเทพฯ 10400", "เก็บเงินปลายทาง (COD)", "ฝากนิติคอนโด", "UTS-8899", "คุณแพรว", 150, 300, 0, "delivered", "approved", "ไปรษณีย์ไทย (EMS)", "EF123456789TH", "https://track.thailandpost.co.th/?trackNumber=EF123456789TH", 400, "0871112233", 0, "", "", "", "2026-12-29 15:11:05"),
            ("ORD-UTS109", "ไฟเบอร์ นูทรีเอส (Nutri S Fiber)", "ไฟเบอร์ นูทรีเอส • เซต 3 กล่อง (คุ้มสุด) • ฿1,090", 3, "คุณนุ่น วัยใส", "0901062006", "15/3 รังสิต ปทุมธานี 12130", "โอนผ่าน PromptPay QR", "", "UTS-SOMCHAI", "คุณสมชาย ใจดี", 90, 210, 0, "delivered", "paid", "Flash Express", "TH0199000666B", "https://www.flashexpress.co.th/fle/tracking?se=TH0199000666B", 260, "0901062006", 1, "2026-12-29 20:30:00", "2026-12-30 09:40:00", "โอนค่าคอมเรียบร้อย", "2026-12-29 20:09:00"),
            ("ORD-UTS110", "ยูทีเอส อินซูโป (UTS Insupo)", "ยูทีเอส อินซูโป • 1 กล่อง (ทดลอง) • ฿575", 1, "คุณดาว ออฟฟิศ", "0928884433", "34/5 สาทรใต้ สาทร กรุงเทพฯ 10120", "โอนผ่าน PromptPay QR", "รอแอดมินยืนยันสลิป", "UTS-SOMCHAI", "คุณสมชาย ใจดี", 50, 100, 0, "pending", "pending", "", "", "", 120, "0928884433", 0, "", "", "", "2026-12-30 11:12:00"),
        ]
        for o in seed_orders:
            cur.execute(
                """
                INSERT OR IGNORE INTO orders (
                    order_id, product, package_name, bottles, customer_name, customer_phone, customer_address,
                    payment_method, note, referral_code, referrer_name, coupon_discount_baht, referrer_commission_baht,
                    self_referral_blocked, order_status, commission_status, shipping_carrier, tracking_number,
                    tracking_url, points_earned, member_phone_digits, payment_verified, payment_verified_at,
                    payout_paid_at, payout_note, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                o,
            )

    # Backfill loyalty points & sample vouchers once when point_transactions is empty
    tx_count = cur.execute("SELECT COUNT(*) FROM point_transactions").fetchone()[0]
    if tx_count == 0:
        st_init = load_settings(conn)
        pkg_pts_by_name = {p["name"]: int(p.get("pointsEarn") or 0) for p in st_init.get("packages", [])}
        pkg_pts_by_b = {}
        for p in st_init.get("packages", []):
            b = int(p.get("bottles") or 1)
            if b not in pkg_pts_by_b:
                pkg_pts_by_b[b] = int(p.get("pointsEarn") or 0)
        all_ords = [dict(r) for r in cur.execute("SELECT * FROM orders ORDER BY created_at ASC").fetchall()]
        for o in all_ords:
            pts = int(o.get("points_earned") or 0)
            if pts <= 0:
                pts = pkg_pts_by_name.get(o["product"], pkg_pts_by_b.get(int(o["bottles"] or 1), int(o["bottles"] or 1) * 240))
                cur.execute("UPDATE orders SET points_earned = ? WHERE order_id = ?", (pts, o["order_id"]))
            if o["order_status"] == "delivered" and pts > 0:
                pdig = normalize_phone(o["customer_phone"])
                if pdig:
                    cur.execute(
                        """
                        INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
                        VALUES (?, ?, 'earn', ?, ?, ?, ?, ?)
                        """,
                        (pdig, o["customer_name"], pts, round(pts / POINTS_PER_BAHT, 2), o["order_id"], f"รับแต้มจากคำสั่งซื้อ {o['order_id']} ({o['product']})", o["created_at"]),
                    )
        # Seed realistic welcome campaign points & 1 ready-to-use active voucher for คุณนัท (0891234567) so UAT immediately showcases full Stamp Card + Voucher flow
        cur.execute(
            """
            INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
            VALUES ('0891234567', 'คุณนัท', 'bonus', 1400, 70.0, 'CAMP-WELCOME', 'โบนัสต้อนรับสมาชิก VIP & สะสมแสตมป์ครบ 10 ดวง', ?)
            """,
            (ts,),
        )
        cur.execute(
            """
            INSERT OR IGNORE INTO member_vouchers (voucher_code, phone_digits, member_name, title, points_cost, discount_baht, status, used_order_id, created_at, used_at)
            VALUES ('PTS-VIP50', '0891234567', 'คุณนัท', 'คูปองส่วนลดเงินสด ฿50 (แลก 1,000 แต้ม)', 1000, 50, 'active', '', ?, '')
            """,
            (ts,),
        )
        cur.execute(
            """
            INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
            VALUES ('0891234567', 'คุณนัท', 'redeem', -1000, 50.0, 'PTS-VIP50', 'แลกคูปองส่วนลดเงินสด ฿50 (PTS-VIP50)', ?)
            """,
            (ts,),
        )
        cur.execute(
            """
            INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
            VALUES ('0891234567', 'คุณนัท', 'bonus', 840, 42.0, 'CAMP-STAMP', 'โบนัสสะสมยอดซื้อประจำเดือน (ครบ 10 แสตมป์พร้อมแลก)', ?)
            """,
            (ts,),
        )
    conn.commit()
    conn.close()


def credit_order_points_if_needed(conn, order_row):
    """Idempotently credit loyalty points to customer when order reaches delivered status."""
    if not order_row:
        return 0
    pts = int(order_row["points_earned"] or 0)
    if pts <= 0:
        return 0
    oid = order_row["order_id"]
    owner_digits = (
        order_row["member_phone_digits"]
        if ("member_phone_digits" in order_row.keys() and order_row["member_phone_digits"])
        else normalize_phone(order_row["customer_phone"])
    )
    pdig = normalize_phone(owner_digits)
    if not pdig:
        return 0
    exists = conn.execute(
        "SELECT id FROM point_transactions WHERE tx_type = 'earn' AND ref_id = ?",
        (oid,),
    ).fetchone()
    if exists:
        return 0
    conn.execute(
        """
        INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
        VALUES (?, ?, 'earn', ?, ?, ?, ?, ?)
        """,
        (
            pdig,
            order_row["customer_name"] or "",
            pts,
            round(pts / POINTS_PER_BAHT, 2),
            oid,
            f"รับแต้มจากคำสั่งซื้อ {oid} ({order_row['product']})",
            now_iso(),
        ),
    )
    return pts


def sanitize_settings_for_public(st, is_admin=False):
    out = json.loads(json.dumps(st))
    sv = (out.get("payment") or {}).get("slipVerify")
    if isinstance(sv, dict):
        has_key = bool(str(sv.get("apiKey") or "").strip())
        sv["apiKeyConfigured"] = has_key
        if not is_admin:
            sv["apiKey"] = ""
            sv["branchId"] = ""
            sv["apiEndpoint"] = ""
        else:
            # Mask saved key in UI response so raw secret isn't echoed unnecessarily
            sv["apiKey"] = ""
    lp = out.get("linePlugin")
    if isinstance(lp, dict):
        ll = lp.get("lineLogin")
        if isinstance(ll, dict):
            ll["channelSecretConfigured"] = bool(str(ll.get("channelSecret") or "").strip())
            ll["channelSecret"] = ""
        ma = lp.get("messagingApi")
        if isinstance(ma, dict):
            ma["accessTokenConfigured"] = bool(str(ma.get("channelAccessToken") or "").strip())
            ma["channelAccessToken"] = ""
            if not is_admin:
                ma["adminTargetId"] = ""
    return out


def send_line_push_message(lp_cfg, text_message, target_override=None):
    """Send a real LINE Messaging API push message server-side (never exposes token to client)."""
    if not isinstance(lp_cfg, dict) or not lp_cfg.get("enabled"):
        return {"ok": False, "mode": "disabled", "message": "ปลั๊กอิน LINE ถูกปิดใช้งานอยู่"}
    ma = lp_cfg.get("messagingApi") or {}
    if not ma.get("enabled"):
        return {"ok": False, "mode": "disabled", "message": "โมดูล LINE Messaging API ถูกปิดอยู่"}
    token = str(ma.get("channelAccessToken") or "").strip()
    to_id = str(target_override or ma.get("adminTargetId") or "").strip()
    if not token or not to_id:
        return {"ok": True, "mode": "sandbox_preview", "message": "ทดสอบพรีวิวสำเร็จ (โหมด Sandbox — ยังไม่ได้กรอก Channel Access Token หรือ User/Group ID จริง)"}
    try:
        req_body = json.dumps({
            "to": to_id,
            "messages": [{"type": "text", "text": str(text_message)[:4800]}]
        }).encode("utf-8")
        req = urllib.request.Request(
            "https://api.line.me/v2/bot/message/push",
            data=req_body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {token}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            status_code = getattr(resp, "status", 200)
            return {"ok": 200 <= status_code < 300, "mode": "live_api", "httpStatus": status_code, "message": "ส่งแจ้งเตือนเข้า LINE จริงเรียบร้อยแล้ว ✓"}
    except Exception as exc:
        return {"ok": False, "mode": "live_api_error", "message": f"ส่งเข้า LINE API ไม่สำเร็จ: {exc}"}


def verify_slip_with_provider(pay_cfg, expected_net_baht, qr_payload, slip_data_url):
    """Level 2 real-time Thai Bank Slip API verification (SlipOK / EasySlip / Thunder / Custom)."""
    sv = (pay_cfg or {}).get("slipVerify") or {}
    provider = str(sv.get("provider") or "none").strip().lower()
    api_key = str(sv.get("apiKey") or "").strip()
    if provider == "none" or not api_key:
        return {"status": "not_configured", "verified": False, "message": "ยังไม่ได้เชื่อมต่อ Slip Verify API (ใช้ Level 1 + แอดมินตรวจ)"}

    endpoint = str(sv.get("apiEndpoint") or "").strip()
    branch_id = str(sv.get("branchId") or "").strip()
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    body_obj = {}

    if provider == "slipok":
        if not endpoint:
            if not branch_id:
                return {"status": "error", "verified": False, "message": "กรุณาระบุ Branch ID ของ SlipOK ในหน้าตั้งค่า"}
            endpoint = f"https://api.slipok.com/api/line/apikey/{branch_id}"
        headers["x-authorization"] = api_key
        body_obj = {"data": qr_payload, "log": True, "amount": float(expected_net_baht)} if qr_payload else {"files": slip_data_url, "log": True, "amount": float(expected_net_baht)}
    elif provider == "easyslip":
        endpoint = endpoint or "https://developer.easyslip.com/api/v1/verify"
        headers["Authorization"] = f"Bearer {api_key}"
        body_obj = {"payload": qr_payload} if qr_payload else {"image": slip_data_url}
    elif provider == "thunder":
        endpoint = endpoint or "https://api.thunder.in.th/v1/verify"
        headers["Authorization"] = f"Bearer {api_key}"
        body_obj = {"payload": qr_payload, "checkDuplicate": True} if qr_payload else {"image": slip_data_url, "checkDuplicate": True}
    else:
        if not endpoint:
            return {"status": "error", "verified": False, "message": "กรุณาระบุ Custom API Endpoint ในหน้าตั้งค่า"}
        headers["Authorization"] = f"Bearer {api_key}"
        body_obj = {"payload": qr_payload, "image": slip_data_url, "expectedAmount": float(expected_net_baht)}

    try:
        req = urllib.request.Request(endpoint, data=json.dumps(body_obj).encode("utf-8"), headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=8) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            parsed = json.loads(raw)
        data = parsed.get("data") if isinstance(parsed.get("data"), dict) else parsed
        amt_raw = data.get("amount")
        if isinstance(amt_raw, dict):
            amt_raw = amt_raw.get("amount")
        api_amt = float(amt_raw) if amt_raw is not None else None
        trans_ref = str(data.get("transRef") or data.get("trans_ref") or "").strip()
        receiver = data.get("receiver") if isinstance(data.get("receiver"), dict) else {}
        recv_acc = normalize_phone(str(receiver.get("account", {}).get("value") if isinstance(receiver.get("account"), dict) else receiver.get("account") or ""))

        if api_amt is not None and abs(api_amt - float(expected_net_baht)) > 0.01:
            return {
                "status": "mismatch",
                "verified": False,
                "amount": api_amt,
                "transRef": trans_ref,
                "message": f"🚨 ยอดในสลิป (฿{api_amt:,.2f}) ไม่ตรงกับยอดออเดอร์ (฿{float(expected_net_baht):,.2f})",
            }
        if sv.get("checkReceiverAccount", True) and recv_acc:
            store_acc = normalize_phone(str(pay_cfg.get("bankAccountNumber") or ""))
            store_pp = normalize_phone(str(pay_cfg.get("promptpayId") or ""))
            tail_recv = recv_acc[-4:] if len(recv_acc) >= 4 else recv_acc
            if tail_recv and tail_recv not in (store_acc[-4:], store_pp[-4:]):
                return {
                    "status": "mismatch",
                    "verified": False,
                    "amount": api_amt,
                    "transRef": trans_ref,
                    "message": "🚨 บัญชีปลายทางในสลิปไม่ตรงกับบัญชีรับเงินของร้านค้า",
                }
        return {
            "status": "verified",
            "verified": True,
            "amount": api_amt,
            "transRef": trans_ref,
            "message": f"✓ ยืนยันผ่าน {provider.upper()} API ธนาคารจริงตรงยอดทุกสตางค์",
        }
    except urllib.error.HTTPError as he:
        return {"status": "error", "verified": False, "message": f"API ({provider.upper()}) ตอบกลับ HTTP {he.code} — กรุณาตรวจสลิปด้วยตา"}
    except Exception as exc:
        return {"status": "error", "verified": False, "message": f"เชื่อมต่อ {provider.upper()} ไม่สำเร็จ ({type(exc).__name__}) — สลับให้แอดมินตรวจด้วยตา"}


class ReferralHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def _send_json(self, data, status=HTTPStatus.OK, extra_headers=None):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _get_cookie_value(self, name):
        cookie_hdr = self.headers.get("Cookie", "")
        if not cookie_hdr:
            return None
        c = SimpleCookie()
        try:
            c.load(cookie_hdr)
        except Exception:
            return None
        morsel = c.get(name)
        return morsel.value if morsel else None

    def _get_session_token(self):
        return self._get_cookie_value(SESSION_COOKIE)

    def _get_member_token(self):
        return self._get_cookie_value(MEMBER_SESSION_COOKIE)

    def _get_current_member(self):
        token = self._get_member_token()
        if not token:
            return None
        conn = get_db()
        row = conn.execute(
            "SELECT phone_digits, expires_at FROM member_sessions WHERE token = ?",
            (token,),
        ).fetchone()
        if not row:
            conn.close()
            return None
        if float(row["expires_at"]) < time.time():
            conn.execute("DELETE FROM member_sessions WHERE token = ?", (token,))
            conn.commit()
            conn.close()
            return None
        # Sliding expiration: extend member session on active requests
        conn.execute(
            "UPDATE member_sessions SET expires_at = ? WHERE token = ?",
            (time.time() + MEMBER_SESSION_TTL_SECONDS, token),
        )
        conn.commit()
        member = conn.execute("SELECT * FROM members WHERE phone_digits = ?", (row["phone_digits"],)).fetchone()
        conn.close()
        return dict(member) if member else None

    def _get_current_admin(self):
        token = self._get_session_token()
        if not token:
            return None
        conn = get_db()
        row = conn.execute(
            "SELECT username, expires_at FROM admin_sessions WHERE token = ?",
            (token,),
        ).fetchone()
        if not row:
            conn.close()
            return None
        if float(row["expires_at"]) < time.time():
            conn.execute("DELETE FROM admin_sessions WHERE token = ?", (token,))
            conn.commit()
            conn.close()
            return None
        # Sliding expiration: extend admin idle window on active requests
        conn.execute(
            "UPDATE admin_sessions SET expires_at = ? WHERE token = ?",
            (time.time() + ADMIN_SESSION_TTL_SECONDS, token),
        )
        conn.commit()
        conn.close()
        return row["username"]

    def _require_admin(self):
        admin_user = self._get_current_admin()
        if not admin_user:
            self._send_json({"ok": False, "error": "กรุณาเข้าสู่ระบบแอดมินก่อนใช้งาน"}, HTTPStatus.UNAUTHORIZED)
            return None
        return admin_user

    def _read_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/auth-status":
            user = self._get_current_admin()
            self._send_json({"ok": True, "authenticated": bool(user), "username": user, "sessionTimeoutMinutes": ADMIN_SESSION_TTL_SECONDS // 60})
            return
        if parsed.path == "/api/member/me":
            self.handle_member_me()
            return
        if parsed.path.startswith("/api/voucher/"):
            vcode = parsed.path.split("/api/voucher/", 1)[1].strip().upper()
            self.handle_validate_voucher(vcode)
            return
        if parsed.path == "/api/report":
            if not self._require_admin():
                return
            self.handle_get_report()
            return
        if parsed.path == "/api/line/webhook":
            self._send_json({"ok": True, "provider": "uts-brand-line-webhook"})
            return
        if parsed.path == "/api/line/callback":
            self.send_response(302)
            self.send_header("Location", "/member.html?line_login=connected")
            self.end_headers()
            return
        if parsed.path == "/api/settings":
            is_admin = bool(self._get_current_admin())
            self._send_json({"ok": True, "settings": sanitize_settings_for_public(load_settings(), is_admin=is_admin)})
            return
        if parsed.path == "/api/export.csv":
            if not self._require_admin():
                return
            self.handle_export_csv()
            return
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        try:
            payload = self._read_json()
        except Exception:
            self._send_json({"ok": False, "error": "Invalid JSON body"}, HTTPStatus.BAD_REQUEST)
            return

        if parsed.path == "/api/login":
            self.handle_login(payload)
            return
        if parsed.path == "/api/logout":
            self.handle_logout()
            return
        if parsed.path == "/api/member/register":
            self.handle_member_register(payload)
            return
        if parsed.path == "/api/member/login":
            self.handle_member_login(payload)
            return
        if parsed.path == "/api/member/logout":
            self.handle_member_logout()
            return
        if parsed.path == "/api/member/kyc-bank":
            self.handle_member_kyc_bank(payload)
            return
        if parsed.path == "/api/member/redeem-points":
            self.handle_member_redeem_points(payload)
            return
        if parsed.path == "/api/admin/points/adjust":
            if not self._require_admin():
                return
            self.handle_admin_adjust_points(payload)
            return
        if parsed.path == "/api/referrers":
            self.handle_create_referrer(payload)
            return
        if parsed.path == "/api/track-click":
            self.handle_track_click(payload)
            return
        if parsed.path == "/api/orders":
            self.handle_create_order(payload)
            return
        if parsed.path == "/api/line/webhook":
            self._send_json({"ok": True, "received": True})
            return
        if parsed.path == "/api/admin/line/test-push":
            if not self._require_admin():
                return
            st_cur = load_settings()
            evt = str(payload.get("eventType") or "new_order")
            sample_text = str(payload.get("previewText") or f"🧪 ทดสอบแจ้งเตือน UTS Brand LINE Messaging API ({evt})")
            res = send_line_push_message(st_cur.get("linePlugin"), sample_text)
            self._send_json(res, HTTPStatus.OK if res.get("ok") else HTTPStatus.BAD_REQUEST)
            return
        if parsed.path == "/api/settings":
            if not self._require_admin():
                return
            self.handle_save_settings(payload)
            return
        if parsed.path == "/api/admin/members":
            if not self._require_admin():
                return
            self.handle_admin_create_member(payload)
            return
        if parsed.path == "/api/admin/upload-image":
            if not self._require_admin():
                return
            self.handle_admin_upload_image(payload)
            return
        if parsed.path == "/api/admin/payouts/pay-referrer":
            if not self._require_admin():
                return
            self.handle_admin_pay_referrer(payload)
            return
        if parsed.path == "/api/admin/import-products":
            if not self._require_admin():
                return
            self.handle_admin_import_products(payload)
            return

        if parsed.path.startswith("/api/admin/stock/"):
            if not self._require_admin():
                return
            prod_id = parsed.path.split("/api/admin/stock/", 1)[1].strip()
            try:
                payload = self._read_json()
            except Exception:
                self._send_json({"ok": False, "error": "Invalid JSON body"}, HTTPStatus.BAD_REQUEST)
                return
            self.handle_admin_update_stock(prod_id, payload)
            return
        self._send_json({"ok": False, "error": "Not found"}, HTTPStatus.NOT_FOUND)

    def do_PATCH(self):
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/orders/"):
            if not self._require_admin():
                return
            order_id = parsed.path.split("/api/orders/", 1)[1].strip()
            try:
                payload = self._read_json()
            except Exception:
                self._send_json({"ok": False, "error": "Invalid JSON body"}, HTTPStatus.BAD_REQUEST)
                return
            self.handle_update_order(order_id, payload)
            return
        if parsed.path.startswith("/api/admin/members/"):
            if not self._require_admin():
                return
            phone_digits = normalize_phone(parsed.path.split("/api/admin/members/", 1)[1])
            try:
                payload = self._read_json()
            except Exception:
                self._send_json({"ok": False, "error": "Invalid JSON body"}, HTTPStatus.BAD_REQUEST)
                return
            self.handle_admin_update_member(phone_digits, payload)
            return
        if parsed.path.startswith("/api/admin/stock/"):
            if not self._require_admin():
                return
            prod_id = parsed.path.split("/api/admin/stock/", 1)[1].strip()
            try:
                payload = self._read_json()
            except Exception:
                self._send_json({"ok": False, "error": "Invalid JSON body"}, HTTPStatus.BAD_REQUEST)
                return
            self.handle_admin_update_stock(prod_id, payload)
            return
        self._send_json({"ok": False, "error": "Not found"}, HTTPStatus.NOT_FOUND)

    def handle_login(self, payload):
        username = str(payload.get("username", "")).strip()
        password = str(payload.get("password", ""))
        if not username or not password:
            self._send_json({"ok": False, "error": "กรุณากรอก Username และ Password"}, HTTPStatus.BAD_REQUEST)
            return

        conn = get_db()
        row = conn.execute("SELECT username, password_hash FROM admin_users WHERE username = ?", (username,)).fetchone()
        if not row or not hmac.compare_digest(row["password_hash"], hash_password(password)):
            conn.close()
            self._send_json({"ok": False, "error": "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"}, HTTPStatus.UNAUTHORIZED)
            return

        token = secrets.token_urlsafe(32)
        expires_at = time.time() + ADMIN_SESSION_TTL_SECONDS
        ts = now_iso()
        conn.execute(
            "INSERT INTO admin_sessions (token, username, expires_at, created_at) VALUES (?, ?, ?, ?)",
            (token, username, expires_at, ts),
        )
        conn.execute("UPDATE admin_users SET last_login_at = ? WHERE username = ?", (ts, username))
        conn.commit()
        conn.close()

        cookie_val = f"{SESSION_COOKIE}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={ADMIN_SESSION_TTL_SECONDS}"
        self._send_json(
            {"ok": True, "authenticated": True, "username": username, "sessionTimeoutMinutes": ADMIN_SESSION_TTL_SECONDS // 60},
            HTTPStatus.OK,
            extra_headers={"Set-Cookie": cookie_val},
        )

    def handle_logout(self):
        token = self._get_session_token()
        if token:
            conn = get_db()
            conn.execute("DELETE FROM admin_sessions WHERE token = ?", (token,))
            conn.commit()
            conn.close()
        cookie_val = f"{SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
        self._send_json({"ok": True, "authenticated": False}, HTTPStatus.OK, extra_headers={"Set-Cookie": cookie_val})

    def _issue_member_cookie(self, conn, phone_digits):
        token = secrets.token_urlsafe(32)
        expires_at = time.time() + MEMBER_SESSION_TTL_SECONDS
        conn.execute(
            "INSERT INTO member_sessions (token, phone_digits, expires_at, created_at) VALUES (?, ?, ?, ?)",
            (token, phone_digits, expires_at, now_iso()),
        )
        return f"{MEMBER_SESSION_COOKIE}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={MEMBER_SESSION_TTL_SECONDS}"

    def handle_member_register(self, payload):
        name = str(payload.get("name", "")).strip()
        phone = str(payload.get("phone", "")).strip()
        password = str(payload.get("password", ""))
        digits = normalize_phone(phone)
        if not name or len(digits) < 9 or len(password) < 4:
            self._send_json(
                {"ok": False, "error": "กรุณากรอกชื่อ เบอร์โทรให้ถูกต้อง และรหัสผ่านอย่างน้อย 4 ตัวอักษร"},
                HTTPStatus.BAD_REQUEST,
            )
            return

        conn = get_db()
        existing = conn.execute("SELECT phone_digits FROM members WHERE phone_digits = ?", (digits,)).fetchone()
        if existing:
            conn.close()
            self._send_json({"ok": False, "error": "เบอร์โทรนี้สมัครสมาชิกไว้แล้ว กรุณาเข้าสู่ระบบครับ"}, HTTPStatus.CONFLICT)
            return

        # Auto-link existing referral code if this phone was already a referrer
        ref_row = conn.execute("SELECT code FROM referrers WHERE contact_digits = ?", (digits,)).fetchone()
        ref_code = ref_row["code"] if ref_row else f"UTS-{digits[-4:]}"
        ts = now_iso()

        conn.execute(
            """
            INSERT OR IGNORE INTO referrers (code, name, contact, contact_digits, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (ref_code, name, phone, digits, ts),
        )
        conn.execute(
            """
            INSERT INTO members (
                phone_digits, phone_display, name, password_hash, referral_code,
                kyc_status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, 'unverified', ?, ?)
            """,
            (digits, phone, name, hash_password(password), ref_code, ts, ts),
        )
        cookie_val = self._issue_member_cookie(conn, digits)
        conn.commit()
        conn.close()
        self._send_json(
            {"ok": True, "authenticated": True, "phone": phone, "name": name, "referralCode": ref_code},
            HTTPStatus.OK,
            extra_headers={"Set-Cookie": cookie_val},
        )

    def handle_member_login(self, payload):
        phone = str(payload.get("phone", "")).strip()
        password = str(payload.get("password", ""))
        digits = normalize_phone(phone)
        if not digits or not password:
            self._send_json({"ok": False, "error": "กรุณากรอกเบอร์โทรศัพท์และรหัสผ่าน"}, HTTPStatus.BAD_REQUEST)
            return

        conn = get_db()
        row = conn.execute("SELECT * FROM members WHERE phone_digits = ?", (digits,)).fetchone()
        if not row or not hmac.compare_digest(row["password_hash"], hash_password(password)):
            conn.close()
            self._send_json({"ok": False, "error": "เบอร์โทรศัพท์หรือรหัสผ่านไม่ถูกต้อง"}, HTTPStatus.UNAUTHORIZED)
            return

        cookie_val = self._issue_member_cookie(conn, digits)
        conn.commit()
        conn.close()
        self._send_json(
            {"ok": True, "authenticated": True, "phone": row["phone_display"], "name": row["name"], "referralCode": row["referral_code"]},
            HTTPStatus.OK,
            extra_headers={"Set-Cookie": cookie_val},
        )

    def handle_member_logout(self):
        token = self._get_member_token()
        if token:
            conn = get_db()
            conn.execute("DELETE FROM member_sessions WHERE token = ?", (token,))
            conn.commit()
            conn.close()
        cookie_val = f"{MEMBER_SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
        self._send_json({"ok": True, "authenticated": False}, HTTPStatus.OK, extra_headers={"Set-Cookie": cookie_val})

    def handle_member_kyc_bank(self, payload):
        member = self._get_current_member()
        if not member:
            self._send_json({"ok": False, "error": "กรุณาเข้าสู่ระบบสมาชิกก่อนครับ"}, HTTPStatus.UNAUTHORIZED)
            return

        kyc_full = str(payload.get("kycFullName", "")).strip() or member["kyc_full_name"]
        raw_id = str(payload.get("kycIdCard", "")).strip()
        kyc_id_masked = mask_id_card(raw_id) if raw_id else member["kyc_id_masked"]
        kyc_dob = str(payload.get("kycDob", "")).strip() or member["kyc_dob"]
        kyc_doc = str(payload.get("kycDocName", "")).strip() or member["kyc_doc_name"]

        bank_name = str(payload.get("bankName", "")).strip()
        bank_acc_name = str(payload.get("bankAccountName", "")).strip()
        bank_acc_num = str(payload.get("bankAccountNumber", "")).strip()
        promptpay = str(payload.get("promptpay", "")).strip()

        kyc_status = member["kyc_status"]
        if kyc_full and kyc_id_masked and kyc_status in ("unverified", "rejected"):
            kyc_status = "pending"

        conn = get_db()
        conn.execute(
            """
            UPDATE members
            SET kyc_status = ?, kyc_full_name = ?, kyc_id_masked = ?, kyc_dob = ?, kyc_doc_name = ?,
                bank_name = ?, bank_account_name = ?, bank_account_number = ?, promptpay = ?, updated_at = ?
            WHERE phone_digits = ?
            """,
            (
                kyc_status,
                kyc_full,
                kyc_id_masked,
                kyc_dob,
                kyc_doc,
                bank_name,
                bank_acc_name,
                bank_acc_num,
                promptpay,
                now_iso(),
                member["phone_digits"],
            ),
        )
        conn.commit()
        conn.close()
        self._send_json({"ok": True, "kycStatus": kyc_status, "kycIdMasked": kyc_id_masked})

    @staticmethod
    def _validate_admin_password(password: str):
        if len(password) < 6:
            return "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษรครับ"
        if re.search(r"\s", password):
            return "รหัสผ่านต้องไม่มีช่องว่างครับ"
        return None

    def handle_admin_create_member(self, payload):
        name = str(payload.get("name", "")).strip()
        phone = str(payload.get("phone", "")).strip()
        password = str(payload.get("password", ""))
        digits = normalize_phone(phone)
        if not name or len(digits) < 9:
            self._send_json({"ok": False, "error": "กรุณากรอกชื่อและเบอร์โทรศัพท์ให้ถูกต้อง (อย่างน้อย 9-10 หลัก)"}, HTTPStatus.BAD_REQUEST)
            return
        pw_err = self._validate_admin_password(password)
        if pw_err:
            self._send_json({"ok": False, "error": pw_err}, HTTPStatus.BAD_REQUEST)
            return

        kyc_status = str(payload.get("kycStatus", "unverified")).strip()
        if kyc_status not in ("verified", "pending", "rejected", "unverified"):
            kyc_status = "unverified"
        kyc_full = str(payload.get("kycFullName", "")).strip()
        bank_name = str(payload.get("bankName", "")).strip()
        bank_acc_name = str(payload.get("bankAccountName", "")).strip()
        bank_acc_num = str(payload.get("bankAccountNumber", "")).strip()
        promptpay = str(payload.get("promptpay", "")).strip() or phone

        conn = get_db()
        existing = conn.execute("SELECT phone_digits FROM members WHERE phone_digits = ?", (digits,)).fetchone()
        if existing:
            conn.close()
            self._send_json({"ok": False, "error": "เบอร์โทรนี้มีบัญชีสมาชิกอยู่ในระบบแล้วครับ"}, HTTPStatus.CONFLICT)
            return

        ref_row = conn.execute("SELECT code FROM referrers WHERE contact_digits = ?", (digits,)).fetchone()
        ref_code = ref_row["code"] if ref_row else f"UTS-{digits[-4:]}"
        ts = now_iso()
        conn.execute(
            """
            INSERT OR IGNORE INTO referrers (code, name, contact, contact_digits, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (ref_code, name, phone, digits, ts),
        )
        conn.execute(
            """
            INSERT INTO members (
                phone_digits, phone_display, name, password_hash, referral_code,
                kyc_status, kyc_full_name, bank_name, bank_account_name, bank_account_number, promptpay,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (digits, phone, name, hash_password(password), ref_code, kyc_status, kyc_full, bank_name, bank_acc_name, bank_acc_num, promptpay, ts, ts),
        )
        conn.commit()
        conn.close()
        self._send_json({"ok": True, "phoneDigits": digits, "referralCode": ref_code, "name": name})

    def handle_admin_update_member(self, phone_digits, payload):
        conn = get_db()
        row = conn.execute("SELECT * FROM members WHERE phone_digits = ?", (phone_digits,)).fetchone()
        if not row:
            conn.close()
            self._send_json({"ok": False, "error": "ไม่พบข้อมูลสมาชิก"}, HTTPStatus.NOT_FOUND)
            return

        updates = []
        params = []

        if "name" in payload:
            new_name = str(payload.get("name", "")).strip()
            if not new_name:
                conn.close()
                self._send_json({"ok": False, "error": "ชื่อสมาชิกต้องไม่เป็นค่าว่าง"}, HTTPStatus.BAD_REQUEST)
                return
            updates.append("name = ?")
            params.append(new_name)
            conn.execute("UPDATE referrers SET name = ? WHERE code = ?", (new_name, row["referral_code"]))

        if "kycStatus" in payload:
            status = str(payload.get("kycStatus", "")).strip()
            if status not in ("verified", "pending", "rejected", "unverified"):
                conn.close()
                self._send_json({"ok": False, "error": "Invalid KYC status"}, HTTPStatus.BAD_REQUEST)
                return
            updates.append("kyc_status = ?")
            params.append(status)

        field_map = {
            "kycFullName": "kyc_full_name",
            "kycDob": "kyc_dob",
            "bankName": "bank_name",
            "bankAccountName": "bank_account_name",
            "bankAccountNumber": "bank_account_number",
            "promptpay": "promptpay",
        }
        for js_key, db_col in field_map.items():
            if js_key in payload:
                updates.append(f"{db_col} = ?")
                params.append(str(payload.get(js_key) or "").strip())

        password_reset = False
        if "newPassword" in payload and payload.get("newPassword") is not None:
            new_pw = str(payload.get("newPassword", ""))
            pw_err = self._validate_admin_password(new_pw)
            if pw_err:
                conn.close()
                self._send_json({"ok": False, "error": pw_err}, HTTPStatus.BAD_REQUEST)
                return
            updates.append("password_hash = ?")
            params.append(hash_password(new_pw))
            conn.execute("DELETE FROM member_sessions WHERE phone_digits = ?", (phone_digits,))
            password_reset = True

        if not updates:
            conn.close()
            self._send_json({"ok": False, "error": "ไม่มีข้อมูลที่ต้องการอัปเดต"}, HTTPStatus.BAD_REQUEST)
            return

        updates.append("updated_at = ?")
        params.append(now_iso())
        params.append(phone_digits)
        conn.execute(f"UPDATE members SET {', '.join(updates)} WHERE phone_digits = ?", tuple(params))
        conn.commit()
        updated_row = conn.execute(
            "SELECT phone_digits, phone_display, name, referral_code, kyc_status, kyc_full_name, kyc_id_masked, kyc_dob, kyc_doc_name, bank_name, bank_account_name, bank_account_number, promptpay, created_at, updated_at FROM members WHERE phone_digits = ?",
            (phone_digits,),
        ).fetchone()
        conn.close()
        self._send_json({
            "ok": True,
            "phoneDigits": phone_digits,
            "passwordReset": password_reset,
            "member": dict(updated_row) if updated_row else None,
        })

    def handle_member_me(self):
        member = self._get_current_member()
        if not member:
            self._send_json({"ok": True, "authenticated": False})
            return

        conn = get_db()
        all_orders = [dict(r) for r in conn.execute("SELECT * FROM orders ORDER BY created_at DESC, rowid DESC").fetchall()]
        clicks = [dict(r) for r in conn.execute("SELECT * FROM clicks WHERE referral_code = ? ORDER BY id DESC", (member["referral_code"],)).fetchall()]
        pt_txs = [dict(r) for r in conn.execute("SELECT * FROM point_transactions WHERE phone_digits = ? ORDER BY id DESC", (member["phone_digits"],)).fetchall()]
        vouchers = [dict(r) for r in conn.execute("SELECT * FROM member_vouchers WHERE phone_digits = ? ORDER BY created_at DESC", (member["phone_digits"],)).fetchall()]
        conn.close()

        settings = load_settings()
        price_by_bottles = {}
        for pkg in settings.get("packages", []):
            b = int(pkg.get("bottles") or 1)
            pr = int(pkg.get("price") or 0)
            if pr > 0 and b not in price_by_bottles:
                price_by_bottles[b] = pr
        default_unit = price_by_bottles.get(1, 1200)

        def calc_gross(o):
            b = max(1, int(o["bottles"] or 1))
            m = re.search(r"฿([\d,]+)", str(o.get("package_name") or ""))
            if m:
                try:
                    return int(m.group(1).replace(",", ""))
                except Exception:
                    pass
            return price_by_bottles.get(b, b * default_unit)

        my_orders = []
        commissions = []
        comm_daily_map = {}

        for o in all_orders:
            gross = calc_gross(o)
            disc = int(o["coupon_discount_baht"] or 0)
            o["gross_baht"] = gross
            o["net_baht"] = max(0, gross - disc)

            order_owner_digits = normalize_phone(o.get("member_phone_digits") or "")
            if order_owner_digits:
                is_mine = order_owner_digits == member["phone_digits"]
            else:
                is_mine = normalize_phone(o["customer_phone"]) == member["phone_digits"]
            if is_mine:
                my_orders.append(o)

            if o["referral_code"] == member["referral_code"] and not o["self_referral_blocked"]:
                comm_item = {
                    "orderId": o["order_id"],
                    "createdAt": o["created_at"],
                    "friendName": mask_customer_name(o["customer_name"]),
                    "bottles": o["bottles"],
                    "packageName": o["package_name"],
                    "commissionBaht": int(o["referrer_commission_baht"] or 0),
                    "orderStatus": o["order_status"],
                    "commissionStatus": o["commission_status"],
                    "payoutSlipData": o.get("payout_slip_data") or "",
                    "payoutSlipName": o.get("payout_slip_name") or "",
                    "payoutPaidAt": o.get("payout_paid_at") or "",
                    "payoutNote": o.get("payout_note") or "",
                    "payoutFailedReason": o.get("payout_failed_reason") or "",
                }
                commissions.append(comm_item)
                if o["order_status"] != "cancelled":
                    day_key = str(o["created_at"] or "")[:10]
                    comm_daily_map[day_key] = comm_daily_map.get(day_key, 0) + comm_item["commissionBaht"]

        pending_baht = sum(c["commissionBaht"] for c in commissions if c["commissionStatus"] == "pending")
        approved_baht = sum(c["commissionBaht"] for c in commissions if c["commissionStatus"] == "approved")
        failed_baht = sum(c["commissionBaht"] for c in commissions if c["commissionStatus"] == "failed")
        paid_baht = sum(c["commissionBaht"] for c in commissions if c["commissionStatus"] == "paid")
        active_ref_orders = [c for c in commissions if c["orderStatus"] != "cancelled"]
        conv = round((len(active_ref_orders) / len(clicks)) * 100, 1) if len(clicks) > 0 else 0.0

        # Loyalty Points Wallet & U-Stamp Progress (20 แต้ม = 1 บาท)
        earned_pts = sum(int(t["points"]) for t in pt_txs if int(t["points"]) > 0)
        redeemed_pts = sum(abs(int(t["points"])) for t in pt_txs if int(t["points"]) < 0)
        avail_pts = max(0, sum(int(t["points"]) for t in pt_txs))
        pending_pts = sum(int(o.get("points_earned") or 0) for o in my_orders if o["order_status"] in ("pending", "shipped"))
        stamp_count = min(STAMP_TARGET, avail_pts // STAMP_UNIT_POINTS)
        points_summary = {
            "availablePoints": avail_pts,
            "availableBaht": round(avail_pts / POINTS_PER_BAHT, 2),
            "pendingPoints": pending_pts,
            "totalEarnedPoints": earned_pts,
            "totalRedeemedPoints": redeemed_pts,
            "pointsPerBaht": POINTS_PER_BAHT,
            "stampUnitPoints": STAMP_UNIT_POINTS,
            "stampTarget": STAMP_TARGET,
            "stampCount": stamp_count,
            "stampsReadySets": avail_pts // (STAMP_UNIT_POINTS * STAMP_TARGET),
        }

        safe_member = {
            "phone": member["phone_display"],
            "phoneDigits": member["phone_digits"],
            "name": member["name"],
            "referralCode": member["referral_code"],
            "kycStatus": member["kyc_status"],
            "kycFullName": member["kyc_full_name"],
            "kycIdMasked": member["kyc_id_masked"],
            "kycDob": member["kyc_dob"],
            "kycDocName": member["kyc_doc_name"],
            "bankName": member["bank_name"],
            "bankAccountName": member["bank_account_name"],
            "bankAccountNumber": member["bank_account_number"],
            "promptpay": member["promptpay"],
            "updatedAt": member["updated_at"],
        }

        self._send_json(
            {
                "ok": True,
                "authenticated": True,
                "member": safe_member,
                "summary": {
                    "myOrdersCount": len(my_orders),
                    "myTotalBottles": sum(o["bottles"] for o in my_orders if o["order_status"] != "cancelled"),
                    "myShippingCount": len([o for o in my_orders if o["order_status"] == "shipped"]),
                    "refClicks": len(clicks),
                    "refOrdersCount": len(active_ref_orders),
                    "conversionRate": conv,
                    "pendingCommBaht": pending_baht,
                    "approvedCommBaht": approved_baht,
                    "failedCommBaht": failed_baht,
                    "paidCommBaht": paid_baht,
                    "totalEarnedBaht": pending_baht + approved_baht + failed_baht + paid_baht,
                    "discountPerBottle": int(settings.get("discountPerBottle", DISCOUNT_PER_BOTTLE)),
                    "commissionPerBottle": int(settings.get("commissionPerBottle", COMMISSION_PER_BOTTLE)),
                },
                "myOrders": my_orders,
                "commissions": commissions,
                "commissionDaily": [{"period": k, "amount": v} for k, v in sorted(comm_daily_map.items())],
                "pointsSummary": points_summary,
                "pointTransactions": pt_txs,
                "vouchers": vouchers,
            }
        )

    def handle_validate_voucher(self, vcode):
        if not vcode:
            self._send_json({"ok": False, "error": "กรุณากรอกรหัสคูปองแต้มสะสม"}, HTTPStatus.BAD_REQUEST)
            return
        conn = get_db()
        row = conn.execute("SELECT * FROM member_vouchers WHERE voucher_code = ?", (vcode,)).fetchone()
        conn.close()
        if not row:
            self._send_json({"ok": False, "error": f"ไม่พบรหัสคูปอง {vcode} ในระบบ"}, HTTPStatus.NOT_FOUND)
            return
        if row["status"] != "active":
            self._send_json({"ok": False, "error": f"คูปอง {vcode} ถูกใช้งานไปแล้ว (ออเดอร์ {row['used_order_id'] or '-'})"}, HTTPStatus.BAD_REQUEST)
            return
        self._send_json({
            "ok": True,
            "voucher": {
                "voucherCode": row["voucher_code"],
                "title": row["title"],
                "pointsCost": int(row["points_cost"]),
                "discountBaht": int(row["discount_baht"]),
                "ownerName": row["member_name"],
            },
        })

    def handle_member_redeem_points(self, payload):
        member = self._get_current_member()
        if not member:
            self._send_json({"ok": False, "error": "กรุณาเข้าสู่ระบบสมาชิกก่อนแลกแต้มครับ"}, HTTPStatus.UNAUTHORIZED)
            return
        try:
            pts_cost = int(payload.get("pointsCost") or 0)
        except Exception:
            pts_cost = 0
        if pts_cost < 200 or pts_cost % POINTS_PER_BAHT != 0:
            self._send_json({"ok": False, "error": f"กรุณาระบุจำนวนแต้มขั้นต่ำ 200 แต้ม และเป็นทวีคูณของ {POINTS_PER_BAHT} แต้ม (20 แต้ม = 1 บาท)"}, HTTPStatus.BAD_REQUEST)
            return

        discount_baht = pts_cost // POINTS_PER_BAHT
        title = str(payload.get("title") or f"คูปองส่วนลดเงินสด ฿{discount_baht:,} (แลก {pts_cost:,} แต้ม)").strip()

        conn = get_db()
        cur_pts = int(conn.execute("SELECT COALESCE(SUM(points), 0) FROM point_transactions WHERE phone_digits = ?", (member["phone_digits"],)).fetchone()[0])
        if cur_pts < pts_cost:
            conn.close()
            self._send_json({"ok": False, "error": f"แต้มสะสมไม่เพียงพอ (มี {cur_pts:,} แต้ม ต้องการ {pts_cost:,} แต้ม)"}, HTTPStatus.BAD_REQUEST)
            return

        vcode = f"PTS-{secrets.token_hex(3).upper()}"
        ts = now_iso()
        conn.execute(
            """
            INSERT INTO member_vouchers (voucher_code, phone_digits, member_name, title, points_cost, discount_baht, status, used_order_id, created_at, used_at)
            VALUES (?, ?, ?, ?, ?, ?, 'active', '', ?, '')
            """,
            (vcode, member["phone_digits"], member["name"], title, pts_cost, discount_baht, ts),
        )
        conn.execute(
            """
            INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
            VALUES (?, ?, 'redeem', ?, ?, ?, ?, ?)
            """,
            (member["phone_digits"], member["name"], -pts_cost, float(discount_baht), vcode, f"แลก{title} ({vcode})", ts),
        )
        conn.commit()
        new_avail = cur_pts - pts_cost
        conn.close()
        self._send_json({
            "ok": True,
            "voucher": {
                "voucher_code": vcode,
                "title": title,
                "points_cost": pts_cost,
                "discount_baht": discount_baht,
                "status": "active",
                "created_at": ts,
            },
            "availablePoints": new_avail,
        })

    def handle_admin_adjust_points(self, payload):
        pdig = normalize_phone(payload.get("phoneDigits") or payload.get("phone") or "")
        try:
            pts = int(payload.get("points") or 0)
        except Exception:
            pts = 0
        note = str(payload.get("note") or "แอดมินปรับยอดแต้มแคมเปญ").strip()
        if not pdig or pts == 0:
            self._send_json({"ok": False, "error": "กรุณาเลือกสมาชิกและระบุจำนวนแต้มที่ไม่ใช่ 0 ครับ"}, HTTPStatus.BAD_REQUEST)
            return
        conn = get_db()
        mem = conn.execute("SELECT name FROM members WHERE phone_digits = ?", (pdig,)).fetchone()
        if not mem:
            conn.close()
            self._send_json({"ok": False, "error": "ไม่พบสมาชิกในระบบ"}, HTTPStatus.NOT_FOUND)
            return
        tx_type = "bonus" if pts > 0 else "redeem"
        ts = now_iso()
        conn.execute(
            """
            INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (pdig, mem["name"], tx_type, pts, round(abs(pts) / POINTS_PER_BAHT, 2), f"ADM-{int(time.time()) % 100000}", note, ts),
        )
        conn.commit()
        new_bal = int(conn.execute("SELECT COALESCE(SUM(points), 0) FROM point_transactions WHERE phone_digits = ?", (pdig,)).fetchone()[0])
        conn.close()
        self._send_json({"ok": True, "phoneDigits": pdig, "points": pts, "newBalance": new_bal})

    def handle_create_referrer(self, payload):
        code = str(payload.get("code", "")).strip().upper()
        name = str(payload.get("name", "")).strip()
        contact = str(payload.get("contact", "")).strip()
        if not code or not name or not contact:
            self._send_json({"ok": False, "error": "กรุณาระบุชื่อและช่องทางติดต่อให้ครบ"}, HTTPStatus.BAD_REQUEST)
            return

        conn = get_db()
        conn.execute(
            """
            INSERT INTO referrers (code, name, contact, contact_digits, created_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(code) DO UPDATE SET
              name = excluded.name,
              contact = excluded.contact,
              contact_digits = excluded.contact_digits
            """,
            (code, name, contact, normalize_phone(contact), now_iso()),
        )
        conn.commit()
        conn.close()
        self._send_json({"ok": True, "code": code, "name": name, "contact": contact})

    def handle_track_click(self, payload):
        code = str(payload.get("code", "")).strip().upper()
        owner = str(payload.get("owner", "")).strip()
        source = str(payload.get("source", "link")).strip()
        if not code:
            self._send_json({"ok": False, "error": "Missing code"}, HTTPStatus.BAD_REQUEST)
            return

        conn = get_db()
        conn.execute(
            "INSERT INTO clicks (referral_code, referrer_name, source, created_at) VALUES (?, ?, ?, ?)",
            (code, owner, source, now_iso()),
        )
        conn.commit()
        conn.close()
        self._send_json({"ok": True})

    def handle_admin_upload_image(self, payload):
        data_url = str(payload.get("dataUrl", "")).strip()
        m = re.match(r"^data:(image/(?:jpeg|jpg|png|webp));base64,(.+)$", data_url, re.IGNORECASE | re.DOTALL)
        if not m:
            self._send_json({"ok": False, "error": "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP ครับ"}, HTTPStatus.BAD_REQUEST)
            return
        mime = m.group(1).lower()
        b64_data = m.group(2)
        try:
            raw_bytes = base64.b64decode(b64_data, validate=True)
        except Exception:
            self._send_json({"ok": False, "error": "ข้อมูลรูปภาพไม่ถูกต้อง"}, HTTPStatus.BAD_REQUEST)
            return
        if len(raw_bytes) > 5 * 1024 * 1024:
            self._send_json({"ok": False, "error": "ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB ครับ"}, HTTPStatus.BAD_REQUEST)
            return
        ext_map = {"image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp"}
        ext = ext_map.get(mime, "jpg")
        os.makedirs(UPLOADS_DIR, exist_ok=True)
        fname = f"prod_{int(time.time())}_{secrets.token_hex(4)}.{ext}"
        out_path = os.path.join(UPLOADS_DIR, fname)
        with open(out_path, "wb") as f:
            f.write(raw_bytes)
        self._send_json({"ok": True, "imageUrl": f"uploads/{fname}", "sizeBytes": len(raw_bytes)})

    def handle_save_settings(self, payload):
        merged = load_settings()
        for k in ["productName", "productSubtitle", "topBarNote"]:
            if k in payload and str(payload[k]).strip():
                merged[k] = str(payload[k]).strip()
        for k in ["discountPerBottle", "commissionPerBottle"]:
            if k in payload:
                try:
                    merged[k] = max(0, int(payload[k]))
                except Exception:
                    pass
        if isinstance(payload.get("theme"), dict):
            cur_theme = dict(DEFAULT_SETTINGS["theme"])
            if isinstance(merged.get("theme"), dict):
                cur_theme.update(merged["theme"])
            in_t = payload["theme"]
            valid_themes = ("uts_blue", "health", "beauty", "luxury", "cafe", "tech", "minimal")
            if str(in_t.get("themeId") or "") in valid_themes:
                cur_theme["themeId"] = str(in_t["themeId"])
            for tk in ("customPrimaryHex", "brandName", "brandTagline", "brandLogoEmoji", "brandLogoUrl", "contactPhone", "contactLine"):
                if tk in in_t:
                    cur_theme[tk] = str(in_t.get(tk) or "").strip()
            if isinstance(in_t.get("features"), dict):
                cur_feat = dict(DEFAULT_SETTINGS["theme"]["features"])
                if isinstance(cur_theme.get("features"), dict):
                    cur_feat.update(cur_theme["features"])
                for fk in ("affiliate", "loyalty", "excelImport"):
                    if fk in in_t["features"]:
                        cur_feat[fk] = bool(in_t["features"][fk])
                cur_theme["features"] = cur_feat
            merged["theme"] = cur_theme
        if isinstance(payload.get("linePlugin"), dict):
            cur_lp = json.loads(json.dumps(DEFAULT_SETTINGS["linePlugin"]))
            if isinstance(merged.get("linePlugin"), dict):
                cur_lp["enabled"] = bool(merged["linePlugin"].get("enabled", True))
                for mk in ("oaChat", "lineLogin", "liff", "messagingApi"):
                    if isinstance(merged["linePlugin"].get(mk), dict):
                        cur_lp[mk].update(merged["linePlugin"][mk])
            in_lp = payload["linePlugin"]
            if "enabled" in in_lp:
                cur_lp["enabled"] = bool(in_lp["enabled"])
            if isinstance(in_lp.get("oaChat"), dict):
                cur_lp["oaChat"]["enabled"] = bool(in_lp["oaChat"].get("enabled", True))
                if "oaId" in in_lp["oaChat"]:
                    cur_lp["oaChat"]["oaId"] = str(in_lp["oaChat"]["oaId"] or "").strip() or "@kwd9624f"
                if "prefillTemplate" in in_lp["oaChat"]:
                    cur_lp["oaChat"]["prefillTemplate"] = str(in_lp["oaChat"]["prefillTemplate"] or "").strip()
            if isinstance(in_lp.get("lineLogin"), dict):
                ll = in_lp["lineLogin"]
                cur_lp["lineLogin"]["enabled"] = bool(ll.get("enabled", False))
                for k in ("channelId", "callbackUrl"):
                    if k in ll:
                        cur_lp["lineLogin"][k] = str(ll.get(k) or "").strip()
                if "demoSandboxWhenNoKey" in ll:
                    cur_lp["lineLogin"]["demoSandboxWhenNoKey"] = bool(ll["demoSandboxWhenNoKey"])
                if ll.get("clearChannelSecret"):
                    cur_lp["lineLogin"]["channelSecret"] = ""
                elif str(ll.get("channelSecret") or "").strip():
                    cur_lp["lineLogin"]["channelSecret"] = str(ll["channelSecret"]).strip()
            if isinstance(in_lp.get("liff"), dict):
                lf = in_lp["liff"]
                cur_lp["liff"]["enabled"] = bool(lf.get("enabled", False))
                if "liffId" in lf:
                    cur_lp["liff"]["liffId"] = str(lf.get("liffId") or "").strip()
                if "autoBindProfile" in lf:
                    cur_lp["liff"]["autoBindProfile"] = bool(lf["autoBindProfile"])
            if isinstance(in_lp.get("messagingApi"), dict):
                ma = in_lp["messagingApi"]
                cur_lp["messagingApi"]["enabled"] = bool(ma.get("enabled", False))
                if "adminTargetId" in ma:
                    cur_lp["messagingApi"]["adminTargetId"] = str(ma.get("adminTargetId") or "").strip()
                for ek in ("notifyNewOrder", "notifySlipUploaded", "notifyShipped", "notifyCommissionPaid"):
                    if ek in ma:
                        cur_lp["messagingApi"][ek] = bool(ma[ek])
                if ma.get("clearAccessToken"):
                    cur_lp["messagingApi"]["channelAccessToken"] = ""
                elif str(ma.get("channelAccessToken") or "").strip():
                    cur_lp["messagingApi"]["channelAccessToken"] = str(ma["channelAccessToken"]).strip()
            merged["linePlugin"] = cur_lp
        if isinstance(payload.get("payment"), dict):
            cur_pay = dict(DEFAULT_SETTINGS["payment"])
            if isinstance(merged.get("payment"), dict):
                cur_pay.update(merged["payment"])
            in_p = payload["payment"]
            for bk in ("enableCod", "enableTransfer", "requireSlip"):
                if bk in in_p:
                    cur_pay[bk] = bool(in_p[bk])
            for sk in ("bankName", "bankAccountName", "promptpayName", "paymentNote"):
                if sk in in_p:
                    cur_pay[sk] = str(in_p.get(sk) or "").strip()
            for dk in ("bankAccountNumber", "promptpayId"):
                if dk in in_p:
                    cur_pay[dk] = re.sub(r"\D+", "", str(in_p.get(dk) or ""))
            if "customQrImage" in in_p:
                qr_val = str(in_p.get("customQrImage") or "").strip()
                if not qr_val or qr_val.startswith("data:image/"):
                    cur_pay["customQrImage"] = qr_val[:900000]
            if isinstance(in_p.get("slipVerify"), dict):
                cur_sv = dict(DEFAULT_SETTINGS["payment"]["slipVerify"])
                if isinstance(cur_pay.get("slipVerify"), dict):
                    cur_sv.update(cur_pay["slipVerify"])
                in_sv = in_p["slipVerify"]
                for bk in ("enableLocalGuard", "blockDuplicateSlip", "autoApproveOnApiPass", "checkReceiverAccount"):
                    if bk in in_sv:
                        cur_sv[bk] = bool(in_sv[bk])
                prov = str(in_sv.get("provider") or cur_sv.get("provider") or "none").strip().lower()
                if prov in ("none", "slipok", "easyslip", "thunder", "custom"):
                    cur_sv["provider"] = prov
                for sk in ("apiEndpoint", "branchId"):
                    if sk in in_sv:
                        cur_sv[sk] = str(in_sv.get(sk) or "").strip()
                if in_sv.get("clearApiKey"):
                    cur_sv["apiKey"] = ""
                elif str(in_sv.get("apiKey") or "").strip():
                    cur_sv["apiKey"] = str(in_sv.get("apiKey") or "").strip()
                cur_pay["slipVerify"] = cur_sv
            merged["payment"] = cur_pay
        if isinstance(payload.get("categories"), list):
            cats = []
            for c in payload["categories"]:
                cs = str(c or "").strip()
                if cs and cs not in cats:
                    cats.append(cs)
            if cats:
                merged["categories"] = cats
        active_cats = merged.get("categories") or list(DEFAULT_SETTINGS["categories"])
        if isinstance(payload.get("packages"), list) and len(payload["packages"]) >= 1:
            cleaned_pkgs = []
            for idx, p in enumerate(payload["packages"]):
                try:
                    bottles = max(1, int(p.get("bottles") or 1))
                except Exception:
                    bottles = 1
                try:
                    price = max(0, int(p.get("price") or 0))
                except Exception:
                    price = 0
                try:
                    compare_price = max(0, int(p.get("comparePrice") or 0))
                except Exception:
                    compare_price = 0
                try:
                    discount_baht = max(0, int(p.get("discountBaht") if p.get("discountBaht") is not None else bottles * merged.get("discountPerBottle", DISCOUNT_PER_BOTTLE)))
                except Exception:
                    discount_baht = bottles * DISCOUNT_PER_BOTTLE
                try:
                    commission_baht = max(0, int(p.get("commissionBaht") if p.get("commissionBaht") is not None else bottles * merged.get("commissionPerBottle", COMMISSION_PER_BOTTLE)))
                except Exception:
                    commission_baht = bottles * COMMISSION_PER_BOTTLE
                try:
                    stock = max(0, int(p.get("stock") if p.get("stock") is not None else 50))
                except Exception:
                    stock = 50
                try:
                    min_stock = max(0, int(p.get("minStock") if p.get("minStock") is not None else 10))
                except Exception:
                    min_stock = 10
                status = str(p.get("status") or "active").strip()
                if status not in ("active", "hidden"):
                    status = "active"
                name = str(p.get("name") or f"สินค้า #{idx + 1}").strip()
                sub = str(p.get("sub") or "").strip()
                unit_label = str(p.get("unitLabel") or f"{bottles} กล่อง").strip()
                badge = str(p.get("badge") or "").strip()
                image = str(p.get("image") or "").strip() or "assets/images/products/syn-biota-14.png"
                category = str(p.get("category") or active_cats[0]).strip()
                if category and category not in active_cats:
                    active_cats.append(category)
                sku = str(p.get("sku") or f"SYN-PRD-{idx + 1:02d}").strip().upper()
                pkg_id = str(p.get("id") or f"pkg-{idx + 1}-{int(time.time())}").strip()
                cleaned_pkgs.append({
                    "id": pkg_id,
                    "sku": sku,
                    "category": category,
                    "bottles": bottles,
                    "unitLabel": unit_label,
                    "name": name,
                    "sub": sub,
                    "price": price,
                    "comparePrice": compare_price,
                    "discountBaht": discount_baht,
                    "commissionBaht": commission_baht,
                    "pointsEarn": max(0, int(p.get("pointsEarn") if p.get("pointsEarn") is not None else round((price * 0.01) * POINTS_PER_BAHT / 10) * 10)),
                    "stock": stock,
                    "minStock": min_stock,
                    "status": status,
                    "badge": badge,
                    "image": image,
                })
            merged["categories"] = active_cats
            merged["packages"] = cleaned_pkgs

        conn = get_db()
        conn.execute(
            """
            INSERT INTO settings (key, value_json, updated_at)
            VALUES ('product_settings', ?, ?)
            ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
            """,
            (json.dumps(merged, ensure_ascii=False), now_iso()),
        )
        conn.commit()
        conn.close()
        self._send_json({"ok": True, "settings": merged})

    def handle_admin_update_stock(self, prod_id, payload):
        conn = get_db()
        settings = load_settings(conn)
        found = None
        for p in settings.get("packages", []):
            if str(p.get("id")) == prod_id:
                if "stock" in payload:
                    p["stock"] = max(0, int(payload["stock"]))
                if "minStock" in payload:
                    p["minStock"] = max(0, int(payload["minStock"]))
                if "status" in payload and payload["status"] in ("active", "hidden"):
                    p["status"] = payload["status"]
                found = p
                break
        if not found:
            conn.close()
            self._send_json({"ok": False, "error": "ไม่พบสินค้าที่ต้องการแก้ไขสต็อก"}, HTTPStatus.NOT_FOUND)
            return
        conn.execute(
            """
            INSERT INTO settings (key, value_json, updated_at)
            VALUES ('product_settings', ?, ?)
            ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
            """,
            (json.dumps(settings, ensure_ascii=False), now_iso()),
        )
        conn.commit()
        conn.close()
        self._send_json({"ok": True, "product": found})

    def handle_admin_import_products(self, payload):
        items = payload.get("items")
        stock_mode = str(payload.get("stockMode", "replace")).strip()
        if stock_mode not in ("replace", "add"):
            stock_mode = "replace"
        if not isinstance(items, list) or not items:
            self._send_json({"ok": False, "error": "ไม่มีรายการสินค้าสำหรับนำเข้า"}, HTTPStatus.BAD_REQUEST)
            return

        conn = get_db()
        settings = load_settings(conn)
        cats = list(settings.get("categories") or DEFAULT_SETTINGS["categories"])
        pkgs = list(settings.get("packages") or [])
        by_sku = {str(p.get("sku") or "").strip().upper(): p for p in pkgs if str(p.get("sku") or "").strip()}

        created_count = 0
        updated_count = 0
        skipped_count = 0

        for idx, raw in enumerate(items):
            if not isinstance(raw, dict):
                skipped_count += 1
                continue
            name = str(raw.get("name") or "").strip()
            sku = str(raw.get("sku") or "").strip().upper()
            if not name and not sku:
                skipped_count += 1
                continue
            if not sku:
                sku = f"SYN-IMP-{int(time.time()) % 10000}-{idx + 1:02d}"

            cat = str(raw.get("category") or cats[0]).strip()
            if cat and cat not in cats:
                cats.append(cat)

            try:
                price = max(0, int(float(raw.get("price") or 0)))
            except Exception:
                price = 0
            try:
                compare_price = max(0, int(float(raw.get("comparePrice") or 0)))
            except Exception:
                compare_price = 0
            try:
                discount_baht = max(0, int(float(raw.get("discountBaht") if raw.get("discountBaht") is not None else 100)))
            except Exception:
                discount_baht = 100
            try:
                commission_baht = max(0, int(float(raw.get("commissionBaht") if raw.get("commissionBaht") is not None else 100)))
            except Exception:
                commission_baht = 100
            try:
                stock_in = max(0, int(float(raw.get("stock") if raw.get("stock") is not None else 20)))
            except Exception:
                stock_in = 20
            try:
                min_stock = max(0, int(float(raw.get("minStock") if raw.get("minStock") is not None else 10)))
            except Exception:
                min_stock = 10
            try:
                bottles = max(1, int(float(raw.get("bottles") or 1)))
            except Exception:
                bottles = 1

            unit_label = str(raw.get("unitLabel") or f"{bottles} ชิ้น/กล่อง").strip()
            sub = str(raw.get("sub") or "").strip()
            badge = str(raw.get("badge") or "").strip()
            image = str(raw.get("image") or "").strip() or "assets/images/products/syn-biota-14.png"
            status = str(raw.get("status") or "active").strip()
            if status not in ("active", "hidden"):
                status = "active"

            if sku in by_sku:
                target = by_sku[sku]
                if name:
                    target["name"] = name
                if cat:
                    target["category"] = cat
                if price > 0:
                    target["price"] = price
                if compare_price > 0:
                    target["comparePrice"] = compare_price
                if raw.get("discountBaht") is not None:
                    target["discountBaht"] = discount_baht
                if raw.get("commissionBaht") is not None:
                    target["commissionBaht"] = commission_baht
                if stock_mode == "add":
                    target["stock"] = max(0, int(target.get("stock") or 0)) + stock_in
                else:
                    target["stock"] = stock_in
                target["minStock"] = min_stock
                if raw.get("unitLabel"):
                    target["unitLabel"] = unit_label
                if sub:
                    target["sub"] = sub
                if badge:
                    target["badge"] = badge
                if raw.get("image"):
                    target["image"] = image
                target["status"] = status
                updated_count += 1
            else:
                new_item = {
                    "id": f"prod-imp-{int(time.time() * 1000) % 1000000}-{idx + 1}",
                    "sku": sku,
                    "category": cat,
                    "bottles": bottles,
                    "unitLabel": unit_label,
                    "name": name or f"สินค้า {sku}",
                    "sub": sub,
                    "price": price,
                    "comparePrice": compare_price,
                    "discountBaht": discount_baht,
                    "commissionBaht": commission_baht,
                    "stock": stock_in,
                    "minStock": min_stock,
                    "status": status,
                    "badge": badge,
                    "image": image,
                }
                pkgs.append(new_item)
                by_sku[sku] = new_item
                created_count += 1

        settings["categories"] = cats
        settings["packages"] = pkgs
        conn.execute(
            """
            INSERT INTO settings (key, value_json, updated_at)
            VALUES ('product_settings', ?, ?)
            ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
            """,
            (json.dumps(settings, ensure_ascii=False), now_iso()),
        )
        conn.commit()
        conn.close()
        self._send_json({
            "ok": True,
            "created": created_count,
            "updated": updated_count,
            "skipped": skipped_count,
            "totalProducts": len(pkgs),
            "settings": settings,
        })

    def _check_referrer_payout_eligible(self, conn, ref_code):
        code = str(ref_code or "").strip().upper()
        if not code:
            return False, "🔒 ไม่พบรหัสผู้แนะนำสำหรับออเดอร์นี้", None
        m = conn.execute(
            "SELECT phone_digits, name, kyc_status, bank_name, bank_account_name, bank_account_number, promptpay FROM members WHERE referral_code = ? LIMIT 1",
            (code,),
        ).fetchone()
        if not m:
            return False, f"🔒 ล็อกการโอน: ไม่พบบัญชีสมาชิกที่ลงทะเบียน KYC สำหรับรหัส {code} กรุณาสร้างบัญชีสมาชิกและยืนยัน KYC ก่อนโอนครับ", None
        if str(m["kyc_status"] or "") != "verified":
            return False, f"🔒 ล็อกการโอน: ผู้แนะนำ {m['name']} ({code}) ยังไม่ผ่านการยืนยันตัวตน KYC กรุณาอนุมัติ KYC ก่อนโอนค่าคอมครับ", dict(m)
        if not str(m["bank_name"] or "").strip() or not str(m["bank_account_number"] or "").strip():
            return False, f"🔒 ล็อกการโอน: ผู้แนะนำ {m['name']} ({code}) ยังไม่ได้ผูกชื่อธนาคารและเลขที่บัญชีรับเงิน กรุณาระบุเลขบัญชีก่อนโอนครับ", dict(m)
        return True, "", dict(m)

    def handle_admin_pay_referrer(self, payload):
        code = str(payload.get("code", "")).strip().upper()
        if not code:
            self._send_json({"ok": False, "error": "กรุณาระบุรหัสผู้แนะนำ"}, HTTPStatus.BAD_REQUEST)
            return
        conn = get_db()
        eligible, err_msg, _ = self._check_referrer_payout_eligible(conn, code)
        if not eligible:
            conn.close()
            self._send_json({"ok": False, "code": "PAYOUT_LOCKED_KYC_BANK", "error": err_msg}, HTTPStatus.BAD_REQUEST)
            return
        paid_at = now_iso()
        slip_data = str(payload.get("payoutSlipData") or "").strip()
        if slip_data and not slip_data.startswith("data:image/"):
            slip_data = ""
        slip_data = slip_data[:900000]
        slip_name = str(payload.get("payoutSlipName") or "").strip()[:120]
        payout_note = str(payload.get("payoutNote") or "").strip()[:300]
        cur = conn.execute(
            """
            UPDATE orders
            SET commission_status = 'paid', order_status = 'delivered',
                payout_paid_at = ?, payout_failed_reason = '',
                payout_slip_data = CASE WHEN ? != '' THEN ? ELSE payout_slip_data END,
                payout_slip_name = CASE WHEN ? != '' THEN ? ELSE payout_slip_name END,
                payout_note = CASE WHEN ? != '' THEN ? ELSE payout_note END
            WHERE referral_code = ? AND commission_status IN ('approved', 'failed') AND self_referral_blocked = 0
            """,
            (paid_at, slip_data, slip_data, slip_name, slip_name, payout_note, payout_note, code),
        )
        paid_orders = cur.rowcount
        conn.commit()
        conn.close()
        self._send_json({"ok": True, "code": code, "paidOrders": paid_orders, "payoutPaidAt": paid_at})

    def handle_create_order(self, payload):
        name = str(payload.get("customerName", "")).strip()
        phone = str(payload.get("customerPhone", "")).strip()
        address = str(payload.get("customerAddress", "")).strip()
        payment = str(payload.get("paymentMethod", "เก็บเงินปลายทาง (COD)")).strip()
        package_name = str(payload.get("package", "")).strip()
        product = str(payload.get("product", "UTS Brand")).strip()
        note = str(payload.get("note", "")).strip()
        bottles = max(1, int(payload.get("bottles", 1)))
        ref_code = str(payload.get("referralCode") or "").strip().upper() or None
        ref_name = str(payload.get("referrerName") or "").strip() or None

        if not name or not phone or not address:
            self._send_json({"ok": False, "error": "ข้อมูลผู้รับไม่ครบถ้วน"}, HTTPStatus.BAD_REQUEST)
            return

        current_member = self._get_current_member()
        conn = get_db()
        self_ref_blocked = 0
        customer_digits = normalize_phone(phone)
        member_owner_digits = current_member["phone_digits"] if current_member else customer_digits

        if ref_code:
            row = conn.execute("SELECT * FROM referrers WHERE code = ?", (ref_code,)).fetchone()
            if row:
                ref_name = row["name"]
                if row["contact_digits"] and (
                    (customer_digits and customer_digits == row["contact_digits"])
                    or (member_owner_digits and member_owner_digits == row["contact_digits"])
                ):
                    # Prevent self-referral fraud
                    self_ref_blocked = 1

        settings = load_settings(conn)
        disc_rate = int(settings.get("discountPerBottle", DISCOUNT_PER_BOTTLE))
        comm_rate = int(settings.get("commissionPerBottle", COMMISSION_PER_BOTTLE))
        prod_id = str(payload.get("productId") or payload.get("packageId") or "").strip()
        matched_pkg = None
        for pkg in settings.get("packages", []):
            if (prod_id and pkg.get("id") == prod_id) or (pkg.get("name") == product):
                matched_pkg = pkg
                break

        matched_bundle = None
        if matched_pkg is not None:
            for bopt in (matched_pkg.get("bundleOptions") or []):
                if int(bopt.get("qty") or 0) == bottles:
                    matched_bundle = bopt
                    break

        pkg_base_units = max(1, int((matched_pkg or {}).get("bottles") or 1))
        unit_mult = max(1, round(bottles / pkg_base_units))

        if ref_code and not self_ref_blocked:
            if matched_bundle is not None and matched_bundle.get("discount_baht") is not None:
                discount = max(0, int(matched_bundle.get("discount_baht") or 0))
            elif matched_pkg is not None and matched_pkg.get("discountBaht") is not None:
                discount = max(0, int(matched_pkg.get("discountBaht") or 0) * unit_mult)
            else:
                discount = bottles * disc_rate
            if matched_bundle is not None and matched_bundle.get("commission_baht") is not None:
                commission = max(0, int(matched_bundle.get("commission_baht") or 0))
            elif matched_pkg is not None and matched_pkg.get("commissionBaht") is not None:
                commission = max(0, int(matched_pkg.get("commissionBaht") or 0) * unit_mult)
            else:
                commission = bottles * comm_rate
            comm_status = "pending" if commission > 0 else "none"
        else:
            discount = 0
            commission = 0
            comm_status = "blocked_self_ref" if self_ref_blocked else "none"

        order_id = f"ORD-{int(time.time() * 1000) % 1000000:06d}"
        created_at = now_iso()

        # Per-SKU manual loyalty points (bundle-aware, credited upon delivery)
        if matched_bundle is not None and matched_bundle.get("points_earn") is not None:
            points_earned = max(0, int(matched_bundle.get("points_earn") or 0))
        elif matched_pkg is not None and matched_pkg.get("pointsEarn") is not None:
            points_earned = max(0, int(matched_pkg.get("pointsEarn") or 0) * unit_mult)
        else:
            points_earned = bottles * 120

        # Optional Points Voucher redemption at checkout (20 แต้ม = 1 บาท)
        voucher_code = str(payload.get("voucherCode") or "").strip().upper()
        points_discount = 0
        if voucher_code:
            vrow = conn.execute("SELECT * FROM member_vouchers WHERE voucher_code = ?", (voucher_code,)).fetchone()
            if not vrow or vrow["status"] != "active":
                conn.close()
                self._send_json({"ok": False, "error": f"คูปองแต้มสะสม {voucher_code} ไม่ถูกต้องหรือถูกใช้งานไปแล้ว"}, HTTPStatus.BAD_REQUEST)
                return
            points_discount = max(0, int(vrow["discount_baht"] or 0))
            conn.execute(
                "UPDATE member_vouchers SET status = 'used', used_order_id = ?, used_at = ? WHERE voucher_code = ?",
                (order_id, created_at, voucher_code),
            )

        payment_slip_data = str(payload.get("paymentSlipData") or "").strip()
        if payment_slip_data and not payment_slip_data.startswith("data:image/"):
            payment_slip_data = ""
        payment_slip_data = payment_slip_data[:900000]
        payment_slip_name = str(payload.get("paymentSlipName") or "").strip()[:120]

        # --- Level 1 & Level 2 Anti-Fake-Slip Verification ---
        pay_cfg = settings.get("payment") or {}
        sv_cfg = pay_cfg.get("slipVerify") or {}
        slip_raw_hash = str(payload.get("slipRawHash") or "").strip()[:128]
        slip_sha256 = slip_raw_hash or (hashlib.sha256(payment_slip_data.encode("utf-8")).hexdigest() if payment_slip_data else "")
        slip_qr_payload = str(payload.get("slipQrPayload") or "").strip()[:400]
        slip_trans_ref = str(payload.get("slipTransRef") or "").strip()[:120]
        slip_sending_bank = str(payload.get("slipSendingBank") or "").strip()[:100]
        slip_editors = payload.get("slipEditors") if isinstance(payload.get("slipEditors"), list) else []
        slip_editors = [str(x).strip()[:40] for x in slip_editors if str(x).strip()]

        slip_risk_level = ""
        slip_risk_flags = []
        slip_duplicate_of = ""
        slip_api_status = ""
        slip_api_detail = ""
        payment_verified = 0
        payment_verified_at = ""

        if payment_slip_data:
            # 1) Level 1 Duplicate Slip Check (by SHA-256 fingerprint OR Thai Bank Mini-QR transRef)
            dup_row = None
            if slip_trans_ref:
                dup_row = conn.execute(
                    "SELECT order_id FROM orders WHERE order_status != 'cancelled' AND slip_trans_ref = ? LIMIT 1",
                    (slip_trans_ref,),
                ).fetchone()
            if not dup_row and slip_sha256:
                dup_row = conn.execute(
                    "SELECT order_id FROM orders WHERE order_status != 'cancelled' AND slip_sha256 = ? LIMIT 1",
                    (slip_sha256,),
                ).fetchone()
            if dup_row:
                slip_duplicate_of = dup_row["order_id"]
                if sv_cfg.get("blockDuplicateSlip", True):
                    conn.close()
                    self._send_json(
                        {
                            "ok": False,
                            "error": f"🚨 ตรวจพบสลิปโอนเงินซ้ำกับออเดอร์ {slip_duplicate_of}! กรุณาแนบสลิปการโอนใหม่สำหรับคำสั่งซื้อนี้ครับ",
                            "duplicateOrderId": slip_duplicate_of,
                        },
                        HTTPStatus.BAD_REQUEST,
                    )
                    return
                slip_risk_level = "duplicate"
                slip_risk_flags.append(f"🚨 พบสลิปซ้ำกับออเดอร์ {slip_duplicate_of}")

            if slip_editors:
                slip_risk_flags.append(f"⚠️ พบร่องรอยโปรแกรมแต่งภาพในไฟล์ ({', '.join(slip_editors)})")
                if slip_risk_level != "duplicate":
                    slip_risk_level = "high"

            if slip_trans_ref:
                slip_risk_flags.append(f"✓ พบ Mini-QR ธนาคารไทย: {slip_sending_bank or 'ธนาคารไทย'} (Ref: {slip_trans_ref})")
                if not slip_risk_level:
                    slip_risk_level = "low"
            else:
                slip_risk_flags.append("🔍 ไม่พบ Mini-QR จากการสแกนเบื้องต้น (แนะนำแอดมินตรวจยอดกับแอปธนาคาร)")
                if not slip_risk_level:
                    slip_risk_level = "medium"

            # 2) Level 2 Real-Time Bank Slip API Check (if configured)
            gross_est = int(matched_pkg.get("price") or 0) if matched_pkg else (bottles * 1200)
            expected_net = max(0, gross_est - discount - points_discount)
            api_res = verify_slip_with_provider(pay_cfg, expected_net, slip_qr_payload, payment_slip_data)
            slip_api_status = api_res.get("status", "not_configured")
            slip_api_detail = json.dumps(api_res, ensure_ascii=False)
            if api_res.get("message"):
                slip_risk_flags.append(api_res["message"])
            if api_res.get("verified") and slip_risk_level != "duplicate":
                slip_risk_level = "verified_api"
                if sv_cfg.get("autoApproveOnApiPass", True):
                    payment_verified = 1
                    payment_verified_at = created_at
            elif slip_api_status == "mismatch" and slip_risk_level != "duplicate":
                slip_risk_level = "high"

        conn.execute(
            """
            INSERT INTO orders (
                order_id, product, package_name, bottles,
                customer_name, customer_phone, customer_address, payment_method, note,
                referral_code, referrer_name, coupon_discount_baht, referrer_commission_baht,
                self_referral_blocked, order_status, commission_status,
                points_earned, voucher_code_used, points_discount_baht, member_phone_digits,
                payment_slip_data, payment_slip_name, payment_verified, payment_verified_at,
                slip_sha256, slip_qr_payload, slip_trans_ref, slip_sending_bank,
                slip_risk_level, slip_risk_flags, slip_duplicate_of, slip_api_status, slip_api_detail, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                order_id,
                product,
                package_name,
                bottles,
                name,
                phone,
                address,
                payment,
                note,
                ref_code,
                ref_name,
                discount,
                commission,
                self_ref_blocked,
                comm_status,
                points_earned,
                voucher_code,
                points_discount,
                member_owner_digits,
                payment_slip_data,
                payment_slip_name,
                payment_verified,
                payment_verified_at,
                slip_sha256,
                slip_qr_payload,
                slip_trans_ref,
                slip_sending_bank,
                slip_risk_level,
                json.dumps(slip_risk_flags, ensure_ascii=False),
                slip_duplicate_of,
                slip_api_status,
                slip_api_detail,
                created_at,
            ),
        )
        # Deduct 1 stock unit from matched catalog item when stock > 0
        prod_id = str(payload.get("productId") or "").strip()
        stock_changed = False
        for pkg in settings.get("packages", []):
            if (prod_id and pkg.get("id") == prod_id) or (pkg.get("name") == product):
                cur_stock = int(pkg.get("stock") if pkg.get("stock") is not None else 50)
                if cur_stock > 0:
                    pkg["stock"] = cur_stock - 1
                    stock_changed = True
                break
        if stock_changed:
            conn.execute(
                """
                INSERT INTO settings (key, value_json, updated_at)
                VALUES ('product_settings', ?, ?)
                ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
                """,
                (json.dumps(settings, ensure_ascii=False), now_iso()),
            )
        existing_partner = current_member
        if not existing_partner and customer_digits:
            existing_partner = conn.execute(
                "SELECT name, referral_code FROM members WHERE phone_digits = ? LIMIT 1",
                (customer_digits,),
            ).fetchone()
        conn.commit()
        conn.close()

        self._send_json(
            {
                "ok": True,
                "orderId": order_id,
                "referralCode": ref_code,
                "referrerName": ref_name,
                "couponDiscountBaht": discount,
                "referrerCommissionBaht": commission,
                "selfReferralBlocked": bool(self_ref_blocked),
                "orderStatus": "pending",
                "commissionStatus": comm_status,
                "pointsEarned": points_earned,
                "voucherCodeUsed": voucher_code,
                "pointsDiscountBaht": points_discount,
                "memberPhoneDigits": member_owner_digits,
                "memberName": current_member["name"] if current_member else (existing_partner["name"] if existing_partner else None),
                "isRegisteredPartner": bool(existing_partner),
                "partnerLoggedIn": bool(current_member),
                "hasPaymentSlip": bool(payment_slip_data),
                "paymentSlipName": payment_slip_name,
                "paymentVerified": bool(payment_verified),
                "slipRiskLevel": slip_risk_level,
                "slipRiskFlags": slip_risk_flags,
                "slipApiStatus": slip_api_status,
                "createdAt": created_at,
            }
        )

    def handle_update_order(self, order_id, payload):
        action = str(payload.get("action", "")).strip()
        conn = get_db()
        row = conn.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,)).fetchone()
        if not row:
            conn.close()
            self._send_json({"ok": False, "error": "ไม่พบออเดอร์"}, HTTPStatus.NOT_FOUND)
            return

        new_order_status = row["order_status"]
        new_comm_status = row["commission_status"]
        new_carrier = row["shipping_carrier"] if "shipping_carrier" in row.keys() else ""
        new_tracking = row["tracking_number"] if "tracking_number" in row.keys() else ""
        new_tracking_url = row["tracking_url"] if "tracking_url" in row.keys() else ""
        new_pay_verified = int(row["payment_verified"]) if "payment_verified" in row.keys() and row["payment_verified"] else 0
        new_pay_verified_at = row["payment_verified_at"] if "payment_verified_at" in row.keys() and row["payment_verified_at"] else ""
        new_payout_slip_data = row["payout_slip_data"] if "payout_slip_data" in row.keys() and row["payout_slip_data"] else ""
        new_payout_slip_name = row["payout_slip_name"] if "payout_slip_name" in row.keys() and row["payout_slip_name"] else ""
        new_payout_paid_at = row["payout_paid_at"] if "payout_paid_at" in row.keys() and row["payout_paid_at"] else ""
        new_payout_note = row["payout_note"] if "payout_note" in row.keys() and row["payout_note"] else ""
        new_payout_failed_reason = row["payout_failed_reason"] if "payout_failed_reason" in row.keys() and row["payout_failed_reason"] else ""

        if action == "verify_payment":
            new_pay_verified = 1
            new_pay_verified_at = now_iso()
        elif action == "api_recheck_slip":
            settings_now = load_settings(conn)
            pay_cfg_now = settings_now.get("payment") or {}
            gross_m = re.search(r"฿([\d,]+)", str(row["package_name"] or ""))
            gross_est = int(gross_m.group(1).replace(",", "")) if gross_m else (int(row["bottles"] or 1) * 1200)
            exp_net = max(0, gross_est - int(row["coupon_discount_baht"] or 0) - int(row["points_discount_baht"] or 0))
            api_res = verify_slip_with_provider(pay_cfg_now, exp_net, row["slip_qr_payload"] or "", row["payment_slip_data"] or "")
            new_api_status = api_res.get("status", "not_configured")
            new_risk = row["slip_risk_level"] or "medium"
            if api_res.get("verified"):
                new_risk = "verified_api"
                new_pay_verified = 1
                new_pay_verified_at = now_iso()
            elif new_api_status == "mismatch":
                new_risk = "high"
            conn.execute(
                "UPDATE orders SET slip_api_status = ?, slip_api_detail = ?, slip_risk_level = ?, payment_verified = ?, payment_verified_at = ? WHERE order_id = ?",
                (new_api_status, json.dumps(api_res, ensure_ascii=False), new_risk, new_pay_verified, new_pay_verified_at, order_id),
            )
            conn.commit()
            conn.close()
            self._send_json({"ok": True, "orderId": order_id, "apiResult": api_res, "paymentVerified": bool(new_pay_verified), "slipRiskLevel": new_risk})
            return
        elif action == "update_shipping":
            new_carrier = str(payload.get("shippingCarrier", "")).strip()
            new_tracking = str(payload.get("trackingNumber", "")).strip()
            new_tracking_url = str(payload.get("trackingUrl", "")).strip()
            requested_status = str(payload.get("orderStatus", "shipped")).strip()
            if requested_status in ("pending", "shipped", "delivered"):
                new_order_status = requested_status
            if new_order_status == "delivered" and row["referrer_commission_baht"] > 0 and row["commission_status"] != "paid":
                new_comm_status = "approved"
        elif action == "approve_delivery":
            new_order_status = "delivered"
            if row["referrer_commission_baht"] > 0 and row["commission_status"] != "paid":
                new_comm_status = "approved"
        elif action == "mark_paid":
            if int(row["referrer_commission_baht"] or 0) > 0:
                eligible, err_msg, _ = self._check_referrer_payout_eligible(conn, row["referral_code"])
                if not eligible:
                    conn.close()
                    self._send_json({"ok": False, "code": "PAYOUT_LOCKED_KYC_BANK", "error": err_msg}, HTTPStatus.BAD_REQUEST)
                    return
                new_comm_status = "paid"
            new_order_status = "delivered"
            slip_data = str(payload.get("payoutSlipData") or "").strip()
            if slip_data:
                if not slip_data.startswith("data:image/"):
                    slip_data = ""
                else:
                    new_payout_slip_data = slip_data[:900000]
            slip_name = str(payload.get("payoutSlipName") or "").strip()[:120]
            if slip_name:
                new_payout_slip_name = slip_name
            p_note = str(payload.get("payoutNote") or "").strip()[:300]
            if p_note or "payoutNote" in payload:
                new_payout_note = p_note
            new_payout_paid_at = now_iso()
            new_payout_failed_reason = ""
        elif action == "mark_payout_failed":
            reason = str(payload.get("payoutFailedReason") or "").strip()[:240]
            if not reason:
                reason = "เลขบัญชีธนาคารไม่ถูกต้อง / โอนไม่สำเร็จ"
            if int(row["referrer_commission_baht"] or 0) > 0:
                new_comm_status = "failed"
            new_payout_failed_reason = reason
            new_payout_paid_at = ""
        elif action == "retry_payout":
            if int(row["referrer_commission_baht"] or 0) > 0:
                new_comm_status = "approved"
            new_payout_failed_reason = ""
        elif action == "cancel_order":
            new_order_status = "cancelled"
            if row["referrer_commission_baht"] > 0:
                new_comm_status = "cancelled"
        else:
            conn.close()
            self._send_json({"ok": False, "error": "Unsupported action"}, HTTPStatus.BAD_REQUEST)
            return

        conn.execute(
            """
            UPDATE orders
            SET order_status = ?, commission_status = ?,
                shipping_carrier = ?, tracking_number = ?, tracking_url = ?,
                payment_verified = ?, payment_verified_at = ?,
                payout_slip_data = ?, payout_slip_name = ?, payout_paid_at = ?,
                payout_note = ?, payout_failed_reason = ?
            WHERE order_id = ?
            """,
            (
                new_order_status, new_comm_status, new_carrier, new_tracking, new_tracking_url,
                new_pay_verified, new_pay_verified_at,
                new_payout_slip_data, new_payout_slip_name, new_payout_paid_at,
                new_payout_note, new_payout_failed_reason, order_id,
            ),
        )
        points_credited = 0
        if new_order_status == "delivered":
            points_credited = credit_order_points_if_needed(conn, row)
        conn.commit()
        conn.close()
        self._send_json(
            {
                "ok": True,
                "orderId": order_id,
                "orderStatus": new_order_status,
                "commissionStatus": new_comm_status,
                "shippingCarrier": new_carrier,
                "trackingNumber": new_tracking,
                "trackingUrl": new_tracking_url,
                "paymentVerified": bool(new_pay_verified),
                "paymentVerifiedAt": new_pay_verified_at,
                "hasPayoutSlip": bool(new_payout_slip_data),
                "payoutSlipName": new_payout_slip_name,
                "payoutPaidAt": new_payout_paid_at,
                "payoutNote": new_payout_note,
                "payoutFailedReason": new_payout_failed_reason,
                "pointsCredited": points_credited,
            }
        )

    def handle_get_report(self):
        conn = get_db()
        orders = [dict(r) for r in conn.execute("SELECT * FROM orders ORDER BY created_at DESC, rowid DESC").fetchall()]
        referrers = [dict(r) for r in conn.execute("SELECT * FROM referrers ORDER BY created_at DESC").fetchall()]
        clicks = [dict(r) for r in conn.execute("SELECT * FROM clicks ORDER BY id DESC").fetchall()]
        members = [dict(r) for r in conn.execute("SELECT phone_digits, phone_display, name, referral_code, kyc_status, kyc_full_name, kyc_id_masked, kyc_dob, kyc_doc_name, bank_name, bank_account_name, bank_account_number, promptpay, created_at, updated_at FROM members ORDER BY updated_at DESC").fetchall()]
        point_txs = [dict(r) for r in conn.execute("SELECT * FROM point_transactions ORDER BY id DESC").fetchall()]
        vouchers = [dict(r) for r in conn.execute("SELECT * FROM member_vouchers ORDER BY created_at DESC").fetchall()]
        conn.close()
        member_by_code = {m["referral_code"]: m for m in members}

        active_orders = [o for o in orders if o["order_status"] != "cancelled"]
        ref_orders = [o for o in active_orders if o["referral_code"] and not o["self_referral_blocked"]]
        blocked_self_refs = [o for o in orders if o["self_referral_blocked"]]

        # Compute revenue per order from saved package prices (fallback 1,200/bottle)
        settings = load_settings()
        price_by_bottles = {}
        for pkg in settings.get("packages", []):
            b = int(pkg.get("bottles") or 1)
            pr = int(pkg.get("price") or 0)
            if pr > 0 and b not in price_by_bottles:
                price_by_bottles[b] = pr
        default_unit_price = price_by_bottles.get(1, 1200)

        def calc_gross(o):
            b = max(1, int(o["bottles"] or 1))
            pkg_name = str(o.get("package_name") or "")
            m = re.search(r"฿([\d,]+)", pkg_name)
            if m:
                try:
                    return int(m.group(1).replace(",", ""))
                except Exception:
                    pass
            if b in price_by_bottles:
                return price_by_bottles[b]
            return b * default_unit_price

        daily_map = {}
        monthly_map = {}
        today_str = now_iso()[:10]
        month_str = now_iso()[:7]
        today_stats = {"orders": 0, "bottles": 0, "grossBaht": 0, "discountBaht": 0, "netBaht": 0, "commissionBaht": 0}
        month_stats = {"orders": 0, "bottles": 0, "grossBaht": 0, "discountBaht": 0, "netBaht": 0, "commissionBaht": 0}
        total_gross = 0
        total_net = 0

        for o in orders:
            gross = calc_gross(o)
            disc = int(o["coupon_discount_baht"] or 0) + int(o.get("points_discount_baht") or 0)
            net = max(0, gross - disc)
            comm = int(o["referrer_commission_baht"] or 0) if o["commission_status"] != "cancelled" else 0
            o["gross_baht"] = gross
            o["net_baht"] = net
            if o["order_status"] == "cancelled":
                continue

            total_gross += gross
            total_net += net
            day_key = str(o["created_at"] or "")[:10] or today_str
            mon_key = day_key[:7]

            for bucket_map, key in ((daily_map, day_key), (monthly_map, mon_key)):
                if key not in bucket_map:
                    bucket_map[key] = {
                        "period": key,
                        "orders": 0,
                        "bottles": 0,
                        "grossBaht": 0,
                        "discountBaht": 0,
                        "netBaht": 0,
                        "commissionBaht": 0,
                    }
                bkt = bucket_map[key]
                bkt["orders"] += 1
                bkt["bottles"] += int(o["bottles"] or 0)
                bkt["grossBaht"] += gross
                bkt["discountBaht"] += disc
                bkt["netBaht"] += net
                bkt["commissionBaht"] += comm

            if day_key == today_str:
                today_stats["orders"] += 1
                today_stats["bottles"] += int(o["bottles"] or 0)
                today_stats["grossBaht"] += gross
                today_stats["discountBaht"] += disc
                today_stats["netBaht"] += net
                today_stats["commissionBaht"] += comm
            if mon_key == month_str:
                month_stats["orders"] += 1
                month_stats["bottles"] += int(o["bottles"] or 0)
                month_stats["grossBaht"] += gross
                month_stats["discountBaht"] += disc
                month_stats["netBaht"] += net
                month_stats["commissionBaht"] += comm

        daily_sales = sorted(daily_map.values(), key=lambda x: x["period"], reverse=True)
        monthly_sales = sorted(monthly_map.values(), key=lambda x: x["period"], reverse=True)

        total_clicks = len(clicks)
        conversion_rate = round((len(ref_orders) / total_clicks) * 100, 1) if total_clicks > 0 else 0.0

        summary = {
            "totalOrders": len(orders),
            "activeOrders": len(active_orders),
            "referralOrders": len(ref_orders),
            "organicOrders": len([o for o in active_orders if not o["referral_code"]]),
            "blockedSelfReferrals": len(blocked_self_refs),
            "totalBottles": sum(o["bottles"] for o in active_orders),
            "totalClicks": total_clicks,
            "conversionRate": conversion_rate,
            "totalGrossSalesBaht": total_gross,
            "totalNetSalesBaht": total_net,
            "totalCouponDiscountBaht": sum(o["coupon_discount_baht"] for o in active_orders),
            "pendingCommissionBaht": sum(o["referrer_commission_baht"] for o in orders if o["commission_status"] == "pending"),
            "approvedCommissionBaht": sum(o["referrer_commission_baht"] for o in orders if o["commission_status"] == "approved"),
            "failedCommissionBaht": sum(o["referrer_commission_baht"] for o in orders if o["commission_status"] == "failed"),
            "paidCommissionBaht": sum(o["referrer_commission_baht"] for o in orders if o["commission_status"] == "paid"),
            "totalReferrers": len(referrers),
            "todayDate": today_str,
            "currentMonth": month_str,
            "todaySales": today_stats,
            "monthSales": month_stats,
        }

        # Build leaderboard per referrer code
        ref_map = {}
        for r in referrers:
            ref_map[r["code"]] = {
                "code": r["code"],
                "name": r["name"],
                "contact": r["contact"],
                "clicks": 0,
                "orders": 0,
                "bottles": 0,
                "pendingBaht": 0,
                "approvedBaht": 0,
                "failedBaht": 0,
                "paidBaht": 0,
                "totalEarnedBaht": 0,
                "blockedAttempts": 0,
            }

        for c in clicks:
            code = c["referral_code"]
            if code not in ref_map:
                ref_map[code] = {
                    "code": code,
                    "name": c["referrer_name"] or code,
                    "contact": "-",
                    "clicks": 0,
                    "orders": 0,
                    "bottles": 0,
                    "pendingBaht": 0,
                    "approvedBaht": 0,
                    "paidBaht": 0,
                    "totalEarnedBaht": 0,
                    "blockedAttempts": 0,
                }
            ref_map[code]["clicks"] += 1

        for o in orders:
            code = o["referral_code"]
            if not code:
                continue
            if code not in ref_map:
                ref_map[code] = {
                    "code": code,
                    "name": o["referrer_name"] or code,
                    "contact": "-",
                    "clicks": 0,
                    "orders": 0,
                    "bottles": 0,
                    "pendingBaht": 0,
                    "approvedBaht": 0,
                    "paidBaht": 0,
                    "totalEarnedBaht": 0,
                    "blockedAttempts": 0,
                }
            entry = ref_map[code]
            if o["self_referral_blocked"]:
                entry["blockedAttempts"] += 1
                continue
            if o["order_status"] == "cancelled":
                continue
            entry["orders"] += 1
            entry["bottles"] += o["bottles"]
            if o["commission_status"] == "pending":
                entry["pendingBaht"] += o["referrer_commission_baht"]
            elif o["commission_status"] == "approved":
                entry["approvedBaht"] += o["referrer_commission_baht"]
            elif o["commission_status"] == "failed":
                entry["failedBaht"] += o["referrer_commission_baht"]
            elif o["commission_status"] == "paid":
                entry["paidBaht"] += o["referrer_commission_baht"]
            entry["totalEarnedBaht"] = entry["pendingBaht"] + entry["approvedBaht"] + entry["failedBaht"] + entry["paidBaht"]

        leaderboard = sorted(
            ref_map.values(),
            key=lambda x: (x["totalEarnedBaht"], x["orders"], x["clicks"]),
            reverse=True,
        )
        for item in leaderboard:
            m = member_by_code.get(item["code"])
            item["memberPhoneDigits"] = m["phone_digits"] if m else ""
            item["kycStatus"] = m["kyc_status"] if m else "unverified"
            item["bankName"] = m["bank_name"] if m else ""
            item["bankAccountNumber"] = m["bank_account_number"] if m else ""
            item["bankAccountName"] = m["bank_account_name"] if m else ""
            item["promptpay"] = m["promptpay"] if m else ""

        # Enrich each member with personal order count, commission totals & available loyalty points
        pts_by_member = {}
        for t in point_txs:
            pdig = t["phone_digits"]
            pts_by_member[pdig] = pts_by_member.get(pdig, 0) + int(t["points"] or 0)

        for m in members:
            p_dig = m["phone_digits"]
            m_orders = [o for o in orders if normalize_phone(o["customer_phone"]) == p_dig and o["order_status"] != "cancelled"]
            ref_entry = ref_map.get(m["referral_code"])
            m["myOrdersCount"] = len(m_orders)
            m["myTotalBottles"] = sum(int(o["bottles"] or 0) for o in m_orders)
            m["refClicks"] = ref_entry["clicks"] if ref_entry else 0
            m["refOrdersCount"] = ref_entry["orders"] if ref_entry else 0
            m["pendingBaht"] = ref_entry["pendingBaht"] if ref_entry else 0
            m["approvedBaht"] = ref_entry["approvedBaht"] if ref_entry else 0
            m["failedBaht"] = ref_entry["failedBaht"] if ref_entry else 0
            m["paidBaht"] = ref_entry["paidBaht"] if ref_entry else 0
            m["totalEarnedBaht"] = ref_entry["totalEarnedBaht"] if ref_entry else 0
            m["availablePoints"] = max(0, pts_by_member.get(p_dig, 0))
            m["hasPassword"] = True

        total_pts_earned = sum(int(t["points"]) for t in point_txs if int(t["points"]) > 0)
        total_pts_redeemed = sum(abs(int(t["points"])) for t in point_txs if int(t["points"]) < 0)
        circulating_pts = max(0, sum(int(t["points"]) for t in point_txs))
        points_summary = {
            "totalEarnedPoints": total_pts_earned,
            "totalRedeemedPoints": total_pts_redeemed,
            "circulatingPoints": circulating_pts,
            "liabilityBaht": round(circulating_pts / POINTS_PER_BAHT, 2),
            "redeemedBaht": round(total_pts_redeemed / POINTS_PER_BAHT, 2),
            "totalVouchers": len(vouchers),
            "activeVouchers": len([v for v in vouchers if v["status"] == "active"]),
            "usedVouchers": len([v for v in vouchers if v["status"] == "used"]),
            "pointsPerBaht": POINTS_PER_BAHT,
        }

        self._send_json(
            {
                "ok": True,
                "summary": summary,
                "salesBreakdown": {
                    "daily": daily_sales,
                    "monthly": monthly_sales,
                },
                "leaderboard": leaderboard,
                "members": members,
                "products": settings.get("packages", []),
                "orders": orders,
                "clicks": clicks,
                "recentClicks": clicks[:20],
                "pointsSummary": points_summary,
                "pointTransactions": point_txs,
                "vouchers": vouchers,
            }
        )

    def handle_export_csv(self):
        conn = get_db()
        rows = conn.execute("SELECT * FROM orders ORDER BY created_at DESC").fetchall()
        conn.close()

        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "order_id",
                "created_at",
                "customer_name",
                "customer_phone",
                "package_name",
                "bottles",
                "payment_method",
                "referral_code",
                "referrer_name",
                "coupon_discount_baht",
                "referrer_commission_baht",
                "self_referral_blocked",
                "order_status",
                "commission_status",
                "shipping_carrier",
                "tracking_number",
                "tracking_url",
                "has_payment_slip",
                "payment_verified",
                "payment_verified_at",
            ]
        )
        for r in rows:
            writer.writerow(
                [
                    r["order_id"],
                    r["created_at"],
                    r["customer_name"],
                    r["customer_phone"],
                    r["package_name"],
                    r["bottles"],
                    r["payment_method"],
                    r["referral_code"] or "",
                    r["referrer_name"] or "",
                    r["coupon_discount_baht"],
                    r["referrer_commission_baht"],
                    r["self_referral_blocked"],
                    r["order_status"],
                    r["commission_status"],
                    r["shipping_carrier"] or "",
                    r["tracking_number"] or "",
                    r["tracking_url"] or "",
                    "yes" if r["payment_slip_data"] else "no",
                    "verified" if r["payment_verified"] else "unverified",
                    r["payment_verified_at"] or "",
                ]
            )

        data = ("\ufeff" + buf.getvalue()).encode("utf-8")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/csv; charset=utf-8")
        self.send_header("Content-Disposition", 'attachment; filename="synergy_referral_orders.csv"')
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    init_db()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), ReferralHandler)
    print(f"Serving Synergy Referral Backend on http://127.0.0.1:{PORT}/ (Admin: /admin.html)", flush=True)
    server.serve_forever()

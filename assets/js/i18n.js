const DICT = {
  en: {
    brand_tagline: 'One Platform. Complete Gym Management.',
    nav_home: 'Home', nav_process: 'Process', nav_workouts: 'Workouts', nav_facilities: 'Facilities',
    nav_trainers: 'Trainers', nav_schedule: 'Schedule', nav_plans: 'Plans', nav_shop: 'Shop & Services',
    nav_join: 'Join', nav_login: 'Login', nav_portal: 'Portal',
    hero_badge: 'Train • Transform • Achieve', hero_title_1: 'Transform your', hero_title_2: 'body',
    hero_lead: 'Stronger. Healthier. Happier. AI-powered gym management, workouts, nutrition, bookings, and live member portal in one unified SaaS platform.',
    btn_start_journey: 'Start Your Journey →', btn_explore_workouts: 'Explore Workouts',
    role_super_admin: 'Super Admin', role_gym_admin: 'Gym Admin', role_branch_manager: 'Branch Manager',
    role_trainer: 'Trainer', role_receptionist: 'Receptionist', role_accountant: 'Accountant',
    role_inventory_manager: 'Inventory Manager', role_staff: 'Staff', role_member: 'Member Portal',
    menu_overview: 'Overview', menu_gyms: 'Gyms & Approvals', menu_saas_plans: 'SaaS Plans & Billing',
    menu_support_saas: 'Platform Support', menu_audit: 'Audit & System Logs', menu_branches: 'Branches',
    menu_members: 'Members', menu_memberships: 'Memberships', menu_attendance: 'Attendance & QR',
    menu_crm: 'CRM & Leads', menu_trainers: 'Trainers', menu_workouts: 'Workouts',
    menu_diet: 'Diet & Nutrition', menu_assessments: 'Body Progress', menu_commerce: 'E-Commerce & POS',
    menu_inventory: 'Inventory & Suppliers', menu_services: 'Services & Add-ons', menu_bookings: 'Booking Calendar',
    menu_equipment: 'Equipment Maintenance', menu_lockers: 'Lockers', menu_finance: 'Billing & Accounts',
    menu_payroll: 'Staff & Payroll', menu_comms: 'Notifications & Tickets', menu_referrals: 'Referrals & Loyalty',
    menu_ai: 'AI Intelligence', menu_reports: 'Reports & Exports', menu_settings: 'Settings',
    menu_my_card: 'My Digital Card', menu_my_workouts: 'My Workouts', menu_my_diet: 'My Diet & Water',
    menu_my_progress: 'My Progress', menu_my_bookings: 'My Bookings', menu_my_orders: 'Shop & Orders',
    menu_my_invoices: 'Invoices & Renewals', menu_my_referrals: 'Referrals & Rewards', menu_my_support: 'Support & Feedback',
    all_branches: 'All Branches', export_csv: 'Export CSV', export_excel: 'Export Excel', export_pdf: 'Print / PDF',
    add_new: '+ Add New', save: 'Save', cancel: 'Cancel', logout: 'Sign Out'
  },
  ta: {
    brand_tagline: 'ஒரே தளம். முழுமையான ஜிம் மேலாண்மை.',
    nav_home: 'முகப்பு', nav_process: 'செயல்முறை', nav_workouts: 'பயிற்சிகள்', nav_facilities: 'வசதிகள்',
    nav_trainers: 'பயிற்சியாளர்கள்', nav_schedule: 'அட்டவணை', nav_plans: 'திட்டங்கள்', nav_shop: 'கடை & சேவைகள்',
    nav_join: 'இணையவும்', nav_login: 'உள்நுழைக', nav_portal: 'போர்டல்',
    hero_badge: 'பயிற்சி • மாற்றம் • வெற்றி', hero_title_1: 'உங்கள் உடலை', hero_title_2: 'வலுப்படுத்துங்கள்',
    hero_lead: 'வலிமையான மற்றும் ஆரோக்கியமான வாழ்க்கை. AI பயிற்சி, உணவு திட்டம், முன்பதிவு மற்றும் உறுப்பினர் போர்டல் ஒரே தளத்தில்.',
    btn_start_journey: 'பயணத்தைத் தொடங்குங்கள் →', btn_explore_workouts: 'பயிற்சிகளைப் பார்க்க',
    role_super_admin: 'சூப்பர் அட்மின்', role_gym_admin: 'ஜிம் உரிமையாளர்', role_branch_manager: 'கிளை மேலாளர்',
    role_trainer: 'பயிற்சியாளர்', role_receptionist: 'வரவேற்பாளர்', role_accountant: 'கணக்காளர்',
    role_inventory_manager: 'சரக்கு மேலாளர்', role_staff: 'பணியாளர்', role_member: 'உறுப்பினர் போர்டல்',
    menu_overview: 'கண்ணோட்டம்', menu_gyms: 'ஜிம்கள் & அனுமதி', menu_saas_plans: 'SaaS திட்டங்கள்',
    menu_support_saas: 'தள ஆதரவு', menu_audit: 'தணிக்கை பதிவுகள்', menu_branches: 'கிளைகள்',
    menu_members: 'உறுப்பினர்கள்', menu_memberships: 'உறுப்பினர் திட்டங்கள்', menu_attendance: 'வருகை & QR',
    menu_crm: 'வாடிக்கையாளர் CRM', menu_trainers: 'பயிற்சியாளர்கள்', menu_workouts: 'உடற்பயிற்சிகள்',
    menu_diet: 'உணவு & ஊட்டச்சத்து', menu_assessments: 'உடல் முன்னேற்றம்', menu_commerce: 'கடை & POS பில்லிங்',
    menu_inventory: 'சரக்கு & சப்ளையர்', menu_services: 'சேவைகள் & ஆட்-ஆன்', menu_bookings: 'முன்பதிவு நாட்காட்டி',
    menu_equipment: 'உபகரண பராமரிப்பு', menu_lockers: 'லாக்கர் மேலாண்மை', menu_finance: 'பில்லிங் & கணக்கு',
    menu_payroll: 'பணியாளர் & சம்பளம்', menu_comms: 'அறிவிப்புகள் & டிக்கெட்', menu_referrals: 'பரிந்துரை & வெகுமதி',
    menu_ai: 'AI நுண்ணறிவு', menu_reports: 'அறிக்கைகள் & ஏற்றுமதி', menu_settings: 'அமைப்புகள்',
    menu_my_card: 'என் டிஜிட்டல் கார்டு', menu_my_workouts: 'என் உடற்பயிற்சிகள்', menu_my_diet: 'என் உணவு & தண்ணீர்',
    menu_my_progress: 'என் முன்னேற்றம்', menu_my_bookings: 'என் முன்பதிவுகள்', menu_my_orders: 'பொருட்கள் & ஆர்டர்',
    menu_my_invoices: 'பில் & புதுப்பித்தல்', menu_my_referrals: 'பரிந்துரை வெகுமதிகள்', menu_my_support: 'ஆதரவு & புகார்',
    all_branches: 'அனைத்து கிளைகள்', export_csv: 'CSV பதிவிறக்கம்', export_excel: 'Excel பதிவிறக்கம்', export_pdf: 'அச்சு / PDF',
    add_new: '+ புதிதாக சேர்', save: 'சேமி', cancel: 'ரத்து', logout: 'வெளியேறு'
  }
};
const LANG_KEY = 'gym360_lang';
export function getLang() { try { return localStorage.getItem(LANG_KEY) === 'ta' ? 'ta' : 'en'; } catch { return 'en'; } }
export function setLang(lang) {
  const next = lang === 'ta' ? 'ta' : 'en';
  try { localStorage.setItem(LANG_KEY, next); } catch {}
  document.documentElement.lang = next;
  applyTranslations(next);
  window.dispatchEvent(new CustomEvent('gym360:lang', { detail: { lang: next } }));
  return next;
}
export function t(key, fallback = '') { const lang = getLang(); return DICT[lang]?.[key] ?? DICT.en?.[key] ?? fallback ?? key; }
export function applyTranslations(lang = getLang()) {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    const txt = DICT[lang]?.[k] ?? DICT.en?.[k];
    if (txt) el.textContent = txt;
  });
}

/**
 * AthletIQ Shared Sports, Theme (Dark/Light), & Language (i18n) Module
 * - Provides unified Sports + Esports list (including Free Fire, BGMI, Valorant)
 * - Provides universal Dark/Light mode toggle on every page
 * - Provides EN / HI / MR language toggle translating all page content
 */
(function () {
  const SPORTS_LIST = [
    { value: 'Cricket', label: '🏏 Cricket', category: 'sport' },
    { value: 'Football', label: '⚽ Football', category: 'sport' },
    { value: 'Basketball', label: '🏀 Basketball', category: 'sport' },
    { value: 'Badminton', label: '🏸 Badminton', category: 'sport' },
    { value: 'Kabaddi', label: '🤼 Kabaddi', category: 'sport' },
    { value: 'Athletics', label: '🏃 Athletics / Track & Field', category: 'sport' },
    { value: 'Tennis', label: '🎾 Tennis', category: 'sport' },
    { value: 'Hockey', label: '🏑 Hockey', category: 'sport' },
    { value: 'Volleyball', label: '🏐 Volleyball', category: 'sport' },
    { value: 'Table Tennis', label: '🏓 Table Tennis', category: 'sport' },
    { value: 'Boxing', label: '🥊 Boxing & Combat Sports', category: 'sport' },
    { value: 'Wrestling', label: '🤼‍♂️ Wrestling', category: 'sport' },
    { value: 'Swimming', label: '🏊 Swimming', category: 'sport' },
    { value: 'Free Fire', label: '🔥 Free Fire (FF) [Esports]', category: 'esports' },
    { value: 'BGMI', label: '🎮 BGMI [Esports]', category: 'esports' },
    { value: 'Valorant', label: '🎯 Valorant (Valo) [Esports]', category: 'esports' },
    { value: 'CS2', label: '🔫 Counter-Strike 2 [Esports]', category: 'esports' },
    { value: 'EA FC', label: '🕹️ EA FC / FIFA [Esports]', category: 'esports' }
  ];

  const TRANSLATIONS = {
    en: {
      lang_label: 'EN',
      // Navbar
      nav_home: 'Home',
      nav_profile: 'Profile',
      nav_connect: 'Connect',
      nav_events: 'Events',
      nav_post: 'New Post',
      nav_messages: 'Messages',
      nav_alerts: 'Alerts',
      nav_settings: 'Settings',
      nav_features: 'Features',
      nav_explore: 'Explore Feed',
      nav_scouts: 'Find Scouts',
      nav_signin: 'Sign In',
      nav_join: 'Join Now',
      // Landing Page
      hero_pill_default: 'Real athletes & esports players joining across India',
      hero_headline: 'Your sport. Your future.',
      hero_desc: 'The sports & esports network that connects players, certified coaches and scouting agencies across India and beyond. Post your highlights, get discovered and build your career.',
      hero_cta_primary: 'Get scouted free',
      hero_cta_secondary: 'Explore the community',
      stat_users_joined: 'Users joined',
      stat_users_connected: 'Users connected',
      stat_active_events: 'Active events',
      agency_milestone_default: 'Building a verified community of real athletes — once enough players & coaches connect, partner sports agencies will join to scout directly.',
      badge_verified_athlete: 'Verified athlete',
      badge_trial_req: 'Trial request received',
      feat_title: 'Everything you need to get scouted',
      feat_sub: 'Tools built for athletic progression, training and recruitment.',
      feat1_title: 'Video & photo highlights',
      feat1_desc: 'Publish match clips, drills and stats to an audience of active scouts and coaches.',
      feat1_link: 'Upload media',
      feat2_title: 'Scout & coach connections',
      feat2_desc: 'Filter coaches, academy scouts and agencies by sport, level and location.',
      feat2_link: 'Find people',
      feat3_title: 'Direct messaging',
      feat3_desc: 'Discuss trials, book coaching sessions and answer inquiries in one place.',
      feat3_link: 'Start chatting',
      steps_title: 'Get discovered in three steps',
      step1_title: 'Create your profile',
      step1_desc: 'Add your sport, position, measurements and club.',
      step2_title: 'Post your highlights',
      step2_desc: 'Share clips and updates so scouts can see you play.',
      step3_title: 'Connect and get trials',
      step3_desc: 'Message coaches and agencies and respond to trial invites.',
      cta_title: 'Ready to take your game further?',
      cta_sub: 'Join real players, coaches and esports athletes building their career on AthletIQ.',
      cta_btn1: 'Create your athlete profile',
      cta_btn2: 'Sign in',
      footer_desc: 'The sports networking platform connecting talent with opportunity.',
      footer_platform: 'Platform',
      footer_account: 'Account',
      footer_rights: '© 2026 AthletIQ. All rights reserved.',
      footer_built: 'Built for athletes, coaches and agencies',
      // Auth Pages
      si_brand_title: 'Your Athletic Journey Starts Here.',
      si_brand_sub: 'Connect with coaches, scouts, and elite athletes across India and beyond.',
      si_welcome: 'Welcome back',
      si_sub: 'Sign in to your AthletIQ account',
      si_email_label: 'Email address',
      si_pw_label: 'Password',
      si_forgot: 'Forgot password?',
      si_remember: 'Remember me',
      si_btn: 'Sign In',
      si_google: 'Continue with Google',
      si_otp_toggle: 'Sign in with Mobile OTP',
      si_no_acc: "Don't have an account?",
      si_create_link: 'Create one →',
      ca_brand_title: 'Build your athlete profile.',
      ca_brand_sub: 'Join real players, coaches and agencies across India on AthletIQ. Verified profiles only.',
      ca_title: 'Join AthletIQ',
      ca_sub: 'Create your account or check whether one already exists.',
      ca_tab_create: 'Create account',
      ca_tab_check: 'Check account',
      ca_name: 'Full name',
      ca_role: 'I am a…',
      ca_gender: 'Gender',
      ca_phone: 'Mobile Number (OTP Verification)',
      ca_send_otp: 'Send OTP',
      ca_verify_otp: 'Verify OTP',
      ca_confirm_pw: 'Confirm password',
      ca_btn: 'Create account',
      ca_has_acc: 'Already have an account?',
      // Events & App
      events_title: 'Sports & Esports Events',
      events_sub: 'Discover trials, tournaments, and esports scrims across India — or host your own.',
      events_host_btn: 'Host Event',
      home_post_placeholder: 'Share a match update, workout highlight, or trial news...',
      home_post_btn: 'Post',
      home_upcoming: 'Upcoming Events',
      home_view_all: 'View All',
      home_directory: 'Sports Directory',
      prof_edit_btn: 'Edit Profile',
      prof_share_btn: 'Share'
    },
    hi: {
      lang_label: 'हिन्दी',
      nav_home: 'होम',
      nav_profile: 'प्रोफ़ाइल',
      nav_connect: 'कनेक्ट',
      nav_events: 'इवेंट्स',
      nav_post: 'नई पोस्ट',
      nav_messages: 'संदेश',
      nav_alerts: 'अलर्ट',
      nav_settings: 'सेटिंग्स',
      nav_features: 'विशेषताएँ',
      nav_explore: 'फ़ीड देखें',
      nav_scouts: 'स्काउट्स खोजें',
      nav_signin: 'साइन इन',
      nav_join: 'जुड़ें',
      hero_pill_default: 'पूरे भारत से असली खिलाड़ी और ई-स्पोर्ट्स प्लेयर्स जुड़ रहे हैं',
      hero_headline: 'आपका खेल. आपका भविष्य.',
      hero_desc: 'भारत और दुनिया भर के खिलाड़ियों, प्रमाणित कोचों और स्पोर्ट्स एजेंसियों को जोड़ने वाला स्पोर्ट्स और ई-स्पोर्ट्स नेटवर्क। अपने हाइलाइट्स पोस्ट करें और करियर बनाएँ।',
      hero_cta_primary: 'मुफ़्त प्रोफ़ाइल बनाएँ',
      hero_cta_secondary: 'कम्युनिटी देखें',
      stat_users_joined: 'जुड़े उपयोगकर्ता',
      stat_users_connected: 'कनेक्शन बने',
      stat_active_events: 'सक्रिय इवेंट्स',
      agency_milestone_default: 'हम असली खिलाड़ियों की एक सत्यापित कम्युनिटी बना रहे हैं — पर्याप्त खिलाड़ी जुड़ने पर स्पोर्ट्स एजेंसियाँ सीधे स्काउटिंग के लिए जुड़ेंगी।',
      badge_verified_athlete: 'सत्यापित खिलाड़ी',
      badge_trial_req: 'ट्रायल आमंत्रण प्राप्त',
      feat_title: 'स्काउट होने के लिए हर ज़रूरी टूल',
      feat_sub: 'खिलाड़ियों की प्रगति, ट्रेनिंग और चयन के लिए बनाए गए टूल्स।',
      feat1_title: 'वीडियो और फ़ोटो हाइलाइट्स',
      feat1_desc: 'स्काउट्स और कोचों के लिए अपने मैच क्लिप्स, ड्रिल्स और आँकड़े साझा करें।',
      feat1_link: 'मीडिया अपलोड करें',
      feat2_title: 'स्काउट और कोच कनेक्शन',
      feat2_desc: 'खेल, स्तर और शहर के अनुसार कोच और अकादमी स्काउट्स खोजें।',
      feat2_link: 'लोगों को खोजें',
      feat3_title: 'सीधा संदेश (चैट)',
      feat3_desc: 'ट्रायल्स, कोचिंग सेशन और अवसरों के बारे में सीधे बात करें।',
      feat3_link: 'चैट शुरू करें',
      steps_title: 'तीन आसान चरणों में पहचान बनाएँ',
      step1_title: 'अपनी प्रोफ़ाइल बनाएँ',
      step1_desc: 'अपना खेल, पोज़िशन, शारीरिक विवरण और क्लब जोड़ें।',
      step2_title: 'अपने हाइलाइट्स पोस्ट करें',
      step2_desc: 'अपनी खेल प्रतिभा दिखाने के लिए क्लिप्स और अपडेट्स शेयर करें।',
      step3_title: 'जुड़ें और ट्रायल्स पाएँ',
      step3_desc: 'कोचों और एजेंसियों से जुड़ें और ट्रायल आमंत्रण स्वीकार करें।',
      cta_title: 'अपने खेल को अगले स्तर पर ले जाने के लिए तैयार हैं?',
      cta_sub: 'AthletIQ पर अपना करियर बना रहे असली खिलाड़ियों और कोचों से जुड़ें।',
      cta_btn1: 'अपनी एथलीट प्रोफ़ाइल बनाएँ',
      cta_btn2: 'साइन इन करें',
      footer_desc: 'प्रतिभा को अवसरों से जोड़ने वाला स्पोर्ट्स नेटवर्किंग प्लेटफ़ॉर्म।',
      footer_platform: 'प्लेटफ़ॉर्म',
      footer_account: 'खाता',
      footer_rights: '© 2026 AthletIQ. सर्वाधिकार सुरक्षित।',
      footer_built: 'खिलाड़ियों, कोचों और एजेंसियों के लिए निर्मित',
      si_brand_title: 'आपकी खेल यात्रा यहाँ से शुरू होती है।',
      si_brand_sub: 'भारत और दुनिया भर के कोचों, स्काउट्स और खिलाड़ियों से जुड़ें।',
      si_welcome: 'वापसी पर स्वागत है',
      si_sub: 'अपने AthletIQ खाते में साइन इन करें',
      si_email_label: 'ईमेल पता',
      si_pw_label: 'पासवर्ड',
      si_forgot: 'पासवर्ड भूल गए?',
      si_remember: 'मुझे याद रखें',
      si_btn: 'साइन इन करें',
      si_google: 'Google से जारी रखें',
      si_otp_toggle: 'मोबाइल OTP से साइन इन करें',
      si_no_acc: 'खाता नहीं है?',
      si_create_link: 'नया खाता बनाएँ →',
      ca_brand_title: 'अपनी एथलीट प्रोफ़ाइल बनाएँ।',
      ca_brand_sub: 'पूरे भारत के खिलाड़ियों, कोचों और एजेंसियों से जुड़ें। केवल सत्यापित प्रोफ़ाइल।',
      ca_title: 'AthletIQ से जुड़ें',
      ca_sub: 'नया खाता बनाएँ या जाँचें कि खाता पहले से मौजूद है या नहीं।',
      ca_tab_create: 'खाता बनाएँ',
      ca_tab_check: 'खाता जाँचें',
      ca_name: 'पूरा नाम',
      ca_role: 'मैं हूँ…',
      ca_gender: 'लिंग',
      ca_phone: 'मोबाइल नंबर (OTP सत्यापन)',
      ca_send_otp: 'OTP भेजें',
      ca_verify_otp: 'OTP सत्यापित करें',
      ca_confirm_pw: 'पासवर्ड की पुष्टि करें',
      ca_btn: 'खाता बनाएँ',
      ca_has_acc: 'पहले से खाता है?',
      events_title: 'स्पोर्ट्स और ई-स्पोर्ट्स इवेंट्स',
      events_sub: 'पूरे भारत में ट्रायल्स, टूर्नामेंट और ई-स्पोर्ट्स स्क्रिम्स खोजें — या अपना इवेंट होस्ट करें।',
      events_host_btn: 'इवेंट बनाएँ',
      home_post_placeholder: 'मैच अपडेट, वर्कआउट हाइलाइट या ट्रायल की खबर साझा करें...',
      home_post_btn: 'पोस्ट करें',
      home_upcoming: 'आगामी इवेंट्स',
      home_view_all: 'सभी देखें',
      home_directory: 'स्पोर्ट्स डायरेक्टरी',
      prof_edit_btn: 'प्रोफ़ाइल संपादित करें',
      prof_share_btn: 'शेयर करें'
    },
    mr: {
      lang_label: 'मराठी',
      nav_home: 'मुख्यपृष्ठ',
      nav_profile: 'प्रोफाइल',
      nav_connect: 'कनेक्ट',
      nav_events: 'इव्हेंट्स',
      nav_post: 'नवीन पोस्ट',
      nav_messages: 'संदेश',
      nav_alerts: 'सूचना',
      nav_settings: 'सेटिंग्ज',
      nav_features: 'वैशिष्ट्ये',
      nav_explore: 'फीड पहा',
      nav_scouts: 'स्काउट्स शोधा',
      nav_signin: 'साइन इन',
      nav_join: 'सामील व्हा',
      hero_pill_default: 'संपूर्ण भारतातील खरे खेळाडू आणि ई-स्पोर्ट्स खेळाडू जोडले जात आहेत',
      hero_headline: 'तुमचा खेळ. तुमचे भविष्य.',
      hero_desc: 'भारत आणि जगभरातील खेळाडू, प्रमाणित प्रशिक्षक आणि स्पोर्ट्स एजन्सींना जोडणारे स्पोर्ट्स आणि ई-स्पोर्ट्स नेटवर्क. तुमचे हायलाइट्स शेअर करा आणि करिअर घडवा.',
      hero_cta_primary: 'मोफत प्रोफाइल तयार करा',
      hero_cta_secondary: 'कम्युनिटी पहा',
      stat_users_joined: 'जोडलेले वापरकर्ते',
      stat_users_connected: 'जोडलेले कनेक्शन्स',
      stat_active_events: 'सक्रिय इव्हेंट्स',
      agency_milestone_default: 'आम्ही खऱ्या खेळाडूंची एक विश्वासार्ह कम्युनिटी तयार करत आहोत — पुरेसे खेळाडू जोडल्यावर स्पोर्ट्स एजन्सी थेट स्काउटिंगसाठी जोडल्या जातील.',
      badge_verified_athlete: 'सत्यापित खेळाडू',
      badge_trial_req: 'ट्रायल निमंत्रण प्राप्त',
      feat_title: 'स्काउट होण्यासाठी आवश्यक सर्व साधने',
      feat_sub: 'खेळाडूंची प्रगती, प्रशिक्षण आणि निवडीसाठी तयार केलेली साधने.',
      feat1_title: 'व्हिडिओ आणि फोटो हायलाइट्स',
      feat1_desc: 'स्काउट्स आणि प्रशिक्षकांसाठी तुमचे मॅच क्लिप्स आणि कामगिरी शेअर करा.',
      feat1_link: 'मीडिया अपलोड करा',
      feat2_title: 'स्काउट आणि प्रशिक्षक कनेक्शन',
      feat2_desc: 'खेळ, पातळी आणि शहरानुसार प्रशिक्षक आणि अकादमी स्काउट्स शोधा.',
      feat2_link: 'लोकांना शोधा',
      feat3_title: 'थेट संदेश (चॅट)',
      feat3_desc: 'ट्रायल्स, कोचिंग सेशन्स आणि संधींबाबत थेट संवाद साधा.',
      feat3_link: 'चॅट सुरू करा',
      steps_title: 'तीन सोप्या टप्प्यांत ओळख मिळवा',
      step1_title: 'तुमचे प्रोफाइल तयार करा',
      step1_desc: 'तुमचा खेळ, पोझिशन, शारीरिक माहिती आणि क्लब जोडा.',
      step2_title: 'तुमचे हायलाइट्स पोस्ट करा',
      step2_desc: 'तुमची कौशल्ये दाखवण्यासाठी व्हिडिओ क्लिप्स आणि अपडेट्स शेअर करा.',
      step3_title: 'जोडले जा आणि ट्रायल्स मिळवा',
      step3_desc: 'प्रशिक्षक आणि एजन्सींशी संपर्क साधा आणि ट्रायल निमंत्रणे मिळवा.',
      cta_title: 'तुमचा खेळ पुढच्या स्तरावर नेण्यासाठी तयार आहात का?',
      cta_sub: 'AthletIQ वर करिअर घडवणाऱ्या खऱ्या खेळाडू आणि प्रशिक्षकांमध्ये सामील व्हा.',
      cta_btn1: 'तुमचे खेळाडू प्रोफाइल तयार करा',
      cta_btn2: 'साइन इन करा',
      footer_desc: 'प्रतिभेला संधींशी जोडणारे स्पोर्ट्स नेटवर्किंग प्लॅटफॉर्म.',
      footer_platform: 'प्लॅटफॉर्म',
      footer_account: 'खाते',
      footer_rights: '© 2026 AthletIQ. सर्व हक्क राखीव.',
      footer_built: 'खेळाडू, प्रशिक्षक आणि एजन्सींसाठी निर्मित',
      si_brand_title: 'तुमचा क्रीडा प्रवास येथून सुरू होतो.',
      si_brand_sub: 'भारत आणि जगभरातील प्रशिक्षक, स्काउट्स आणि खेळाडूंशी जोडून घ्या.',
      si_welcome: 'पुन्हा स्वागत आहे',
      si_sub: 'तुमच्या AthletIQ खात्यात साइन इन करा',
      si_email_label: 'ईमेल पत्ता',
      si_pw_label: 'पासवर्ड',
      si_forgot: 'पासवर्ड विसरलात?',
      si_remember: 'मला लक्षात ठेवा',
      si_btn: 'साइन इन करा',
      si_google: 'Google द्वारे सुरू ठेवा',
      si_otp_toggle: 'मोबाईल OTP ने साइन इन करा',
      si_no_acc: 'खाते नाहीये?',
      si_create_link: 'नवीन खाते तयार करा →',
      ca_brand_title: 'तुमचे खेळाडू प्रोफाइल तयार करा.',
      ca_brand_sub: 'संपूर्ण भारतातील खेळाडू, प्रशिक्षक आणि एजन्सींशी जोडून घ्या. फक्त सत्यापित प्रोफाइल्स.',
      ca_title: 'AthletIQ मध्ये सामील व्हा',
      ca_sub: 'नवीन खाते तयार करा किंवा खाते आधीच आहे का ते तपासा.',
      ca_tab_create: 'खाते तयार करा',
      ca_tab_check: 'खाते तपासा',
      ca_name: 'पूर्ण नाव',
      ca_role: 'मी आहे…',
      ca_gender: 'लिंग',
      ca_phone: 'मोबाईल नंबर (OTP पडताळणी)',
      ca_send_otp: 'OTP पाठवा',
      ca_verify_otp: 'OTP तपासा',
      ca_confirm_pw: 'पासवर्डची पुष्टी करा',
      ca_btn: 'खाते तयार करा',
      ca_has_acc: 'आधीच खाते आहे का?',
      events_title: 'स्पोर्ट्स आणि ई-स्पोर्ट्स इव्हेंट्स',
      events_sub: 'संपूर्ण भारतातील ट्रायल्स, स्पर्धा आणि ई-स्पोर्ट्स स्क्रिम्स शोधा — किंवा स्वतःचा इव्हेंट आयोजित करा.',
      events_host_btn: 'इव्हेंट आयोजित करा',
      home_post_placeholder: 'मॅच अपडेट, वर्कआउट हायलाइट किंवा ट्रायलची माहिती शेअर करा...',
      home_post_btn: 'पोस्ट करा',
      home_upcoming: 'आगामी इव्हेंट्स',
      home_view_all: 'सर्व पहा',
      home_directory: 'स्पोर्ट्स डिरेक्टरी',
      prof_edit_btn: 'प्रोफाइल संपादित करा',
      prof_share_btn: 'शेअर करा'
    }
  };

  function getLang() {
    const saved = localStorage.getItem('athletiq:lang');
    return TRANSLATIONS[saved] ? saved : 'en';
  }

  function setLang(lang) {
    if (!TRANSLATIONS[lang]) lang = 'en';
    localStorage.setItem('athletiq:lang', lang);
    applyTranslations(lang);
  }

  function t(key) {
    const lang = getLang();
    return (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS.en[key] || key;
  }

  function applyTranslations(lang) {
    const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key]) el.setAttribute('placeholder', dict[key]);
    });
    const toggleBtn = document.getElementById('langToggleBtn');
    if (toggleBtn) {
      const labelSpan = toggleBtn.querySelector('.lang-code');
      if (labelSpan) labelSpan.textContent = dict.lang_label;
    }
  }

  function isDarkMode() {
    const saved = localStorage.getItem('darkMode');
    return saved === null ? true : saved === 'true';
  }

  function applyTheme(dark) {
    document.body.classList.toggle('dark-mode', dark);
    localStorage.setItem('darkMode', dark);
    const themeBtn = document.getElementById('globalThemeToggleBtn');
    if (themeBtn) {
      themeBtn.innerHTML = dark ? '☀️' : '🌙';
      themeBtn.title = dark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    }
    const settingsToggle = document.getElementById('darkModeToggle');
    if (settingsToggle) settingsToggle.checked = dark;
  }

  function injectHeaderControls() {
    const navLinks = document.querySelector('.nav-links');
    const authHeader = document.querySelector('.form-panel-inner');
    const targetContainer = navLinks || authHeader;
    if (!targetContainer) return;

    const controlsWrap = document.createElement('div');
    controlsWrap.style.cssText = 'display:inline-flex;align-items:center;gap:8px;';
    if (!navLinks && authHeader) {
      controlsWrap.style.float = 'right';
      controlsWrap.style.marginBottom = '10px';
    }

    // Theme Toggle Button
    if (!document.getElementById('globalThemeToggleBtn')) {
      const themeBtn = document.createElement('button');
      themeBtn.type = 'button';
      themeBtn.id = 'globalThemeToggleBtn';
      themeBtn.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:999px;border:1px solid var(--border-color, rgba(255,255,255,0.16));background:var(--bg-surface-elevated, rgba(255,255,255,0.06));color:var(--text-main, #f1f5f9);font-size:15px;cursor:pointer;';
      themeBtn.addEventListener('click', () => applyTheme(!isDarkMode()));
      controlsWrap.appendChild(themeBtn);
    }

    // Language Toggle Button
    if (!document.getElementById('langToggleBtn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'langToggleBtn';
      btn.title = 'Switch Language (English / हिन्दी / मराठी)';
      btn.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid var(--border-color, rgba(255,255,255,0.16));background:var(--bg-surface-elevated, rgba(255,255,255,0.06));color:var(--text-main, #f1f5f9);font-size:12px;font-weight:600;cursor:pointer;';
      btn.innerHTML = '<span>🌐</span><span class="lang-code">' + t('lang_label') + '</span>';

      const order = ['en', 'hi', 'mr'];
      btn.addEventListener('click', () => {
        const cur = getLang();
        const next = order[(order.indexOf(cur) + 1) % order.length];
        setLang(next);
      });
      controlsWrap.appendChild(btn);
    }

    if (navLinks) {
      const divider = navLinks.querySelector('.nav-divider');
      if (divider) navLinks.insertBefore(controlsWrap, divider);
      else navLinks.appendChild(controlsWrap);
    } else {
      targetContainer.insertBefore(controlsWrap, targetContainer.firstChild);
    }
  }

  function populateSportSelect(selectEl, options = {}) {
    if (!selectEl) return;
    const { includeAll = false, allLabel = 'All Sports & Esports', includeEmpty = false, emptyLabel = 'Select Sport / Esport' } = options;
    selectEl.innerHTML = '';

    if (includeAll) {
      const opt = document.createElement('option');
      opt.value = 'all';
      opt.textContent = allLabel;
      selectEl.appendChild(opt);
    } else if (includeEmpty) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = emptyLabel;
      selectEl.appendChild(opt);
    }

    const sportGroup = document.createElement('optgroup');
    sportGroup.label = 'Traditional Sports';
    const esportsGroup = document.createElement('optgroup');
    esportsGroup.label = 'Esports';

    SPORTS_LIST.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.value;
      opt.textContent = item.label;
      if (item.category === 'esports') esportsGroup.appendChild(opt);
      else sportGroup.appendChild(opt);
    });

    selectEl.appendChild(sportGroup);
    selectEl.appendChild(esportsGroup);
  }

  window.AthletIQ_Sports = {
    list: SPORTS_LIST,
    populateSelect: populateSportSelect
  };

  window.AthletIQ_I18N = {
    getLang,
    setLang,
    t,
    applyTranslations
  };

  window.AthletIQ_Theme = {
    isDarkMode,
    applyTheme
  };

  document.addEventListener('DOMContentLoaded', () => {
    injectHeaderControls();
    applyTheme(isDarkMode());
    applyTranslations(getLang());
  });
})();

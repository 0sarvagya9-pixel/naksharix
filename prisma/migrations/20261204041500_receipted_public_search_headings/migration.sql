-- Official public page headings, production revision a65288a3a2763817d0aefa68420bae39742b6c05.
-- Capture manifest 93fd148940f0649b49ce30029cfa49dc318f3c7acde9d8509283b194e27bb97c. Per-page hashes identify the checked HTML and rendered DOM.
-- Twenty-nine existing sources matched byte for byte, including their current
-- document titles and summaries. Their prior source, document and placement
-- rows remain intact. A source first observed here is inserted only once.
BEGIN;
SET LOCAL standard_conforming_strings = on;
LOCK TABLE "PublicSearchSource", "PublicSearchPlacement", "PublicSearchDocument" IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE "PreviewAnswerAlias" IN SHARE MODE;

CREATE TEMP TABLE heading_page (
  path text PRIMARY KEY, locale text NOT NULL, title text NOT NULL, summary text NOT NULL,
  hash text NOT NULL, dom text NOT NULL, checked timestamptz NOT NULL, prior_run text
) ON COMMIT DROP;
CREATE TEMP TABLE heading_term (
  locale text NOT NULL, term text NOT NULL, path text NOT NULL REFERENCES heading_page,
  PRIMARY KEY (locale, term)
) ON COMMIT DROP;
INSERT INTO heading_page VALUES
  ('/about', 'en', 'What is Naksharix? Vedic Astrology Platform | Naksharix', 'Naksharix is an online Vedic astrology platform for free Kundli, Panchang, horoscope, numerology and optional personalized digital reports.', '6a294a99c390e1c2be46a57dfc4629f153069ee6a2d99247bc44b7fba527b83d', '5695513b01f9e146cf038276bc74802c26696a0770d90d9ce1a1a6e45c1a6f53', '2026-12-03T22:55:17.063843+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/astrology', 'en', 'Vedic Astrology: Kundli, Horoscope & More | Naksharix', 'Explore Vedic astrology guides, free Kundli, horoscope, Panchang, numerology, tarot and available report topics with clear limitations.', '08e83ffc3ee9842da8b393476690dd82fec7872cf6c2a8aca5cda8ac6311cf19', '410cb1ee65dc4b80cc21658398ccacccefb7df9ecc3f5366b12e286c67e3d665', '2026-12-03T22:55:17.092852+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/blog', 'en', 'Astrology Blog - Horoscope, Kundli, Numerology and Tarot | Naksharix', 'Read Naksharix astrology articles about horoscope personalization, kundli matching, numerology, tarot reading, panchang, and AI astrology.', 'e1674f07c74d74c28c71c2d0c3e782d0c2c457536c7ef3bda5960a13f17e5de1', '097116e2008a5b6467c5d669df44ffd3cc8943b972bf8f95c04ee7c2750b9a48', '2026-12-03T22:55:16.936833+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/blog/category/horoscope', 'en', 'Horoscope Blog - Naksharix Astrology Guides | Naksharix', 'Daily, weekly, monthly, yearly, love, career, finance, and health horoscope guidance.', '9084b46b06203bf6dfc7b4e13db27d5f26cf52b576cb417eb162a9a6b085c4f3', '4bd7d572bebe365ac2ae917cd9446fc16942a35654cbfdfffac42ea98947ee5b', '2026-12-03T22:55:17.027048+00:00', NULL),
  ('/blog/category/kundli', 'en', 'Kundli Blog - Naksharix Astrology Guides | Naksharix', 'Birth chart, matchmaking, Gun Milan, dosha, dasha, and Vedic astrology explainers.', 'a637c97906b0c55a418d743125a815242d350f5cfb1532471c5899e3737bef60', '56816e604a43142b89cd7eb50ea79af0e9f53712cab72a423566f33ff2f930f0', '2026-12-03T22:55:21.920471+00:00', NULL),
  ('/blog/category/numerology', 'en', 'Numerology Blog - Naksharix Astrology Guides | Naksharix', 'Life path, destiny, soul urge, name, mobile number, and daily numerology content.', '10515087807de53cabe5471fa141189fa7cde390366b59d36bc8f030f66aa8aa', '0814a5c3916f308a7aa9c4859ef842ba281b9a42f006f9a07645f45d86b808c0', '2026-12-03T22:55:21.643968+00:00', NULL),
  ('/blog/category/panchang', 'en', 'Panchang Blog - Naksharix Astrology Guides | Naksharix', 'Tithi, nakshatra, rahu kaal, choghadiya, festivals, muhurat, and Hindu calendar guidance.', '3ca6119144cd2415dc8238c73e2fc9cb27c164f3e89d605b98eeda71744c0339', 'f4766b2e9ad57d6f00ed4ea02ccc0cc948d3eadcf7a39d815e78b4f001b77003', '2026-12-03T22:55:21.627696+00:00', NULL),
  ('/blog/category/puja', 'en', 'Puja and Traditions Blog - Naksharix Astrology Guides | Naksharix', 'Practical Puja preparation, local calendar rules and transparent ceremony coordination.', '3200c7360d17170cdcf9486c18fcb3f9cf3a0c80ebb400561cb976dc4ae95519', '197afc78d4bab454b4a9e4e9e2ae00431343a9332b9c00f473dbf2b169d6cbe2', '2026-12-03T22:55:21.794546+00:00', NULL),
  ('/blog/category/shop', 'en', 'Spiritual Shop Guide Blog - Naksharix Astrology Guides | Naksharix', 'Product identity, image provenance, delivery terms and responsible buying guidance.', 'ae87b65171aaf78941a7e00900b9d671db17f6d2785d978ac5293918a9c49c01', '39295fcf3235c7044b8512742b0acc492f221a3a80807063122d72bf28bb39ae', '2026-12-03T22:55:21.635457+00:00', NULL),
  ('/blog/category/tarot', 'en', 'Tarot Blog - Naksharix Astrology Guides | Naksharix', 'Tarot reading prompts, spreads, AI interpretation, and reflective decision guides.', '40848ab259e131ccf6e073417618b37d9e27d1a04ad891155d6cb208bb0b5cb6', '78841d0b5b21889fe1a517292fa83913be72db117506c03308e5f3a604dd77c5', '2026-12-03T22:55:21.775912+00:00', NULL),
  ('/blog/lagna-vs-rashi', 'en', 'Lagna vs Rashi: Two Common Birth-Chart Terms Explained | Naksharix', 'Understand the traditional difference between ascendant (Lagna) and Moon sign (Rashi), and why accurate birth time matters.', '3cb141e554dcec7def0ece4d294b77fdf4ead2d68c58772fd215cf3e741be6f0', '13674c76ebd292b92ab0f7ed5e886fe5da24e18f5ee910d5229ac538256693db', '2026-12-03T22:55:27.287459+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/calculators', 'en', 'Astrology Calculators: Moon Sign & Lagna | Naksharix', 'Use Naksharix calculators for Moon Sign, Sun Sign, Ascendant, Nakshatra, Ayanamsa, Love, Friendship, and Numerology.', '2e484f1e85de71af50aea90224717ce9e1892bf47b0afa25f36bc68a949c50b1', 'ad3b5f5b8b597e956a49ed6c2058d15f2550f4cf52d0d4936fcc536acc83cff6', '2026-12-03T22:55:30.958023+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/faq', 'en', 'Frequently Asked Questions | Naksharix', 'Find answers about Naksharix premium reports, Razorpay payments, consultation booking, saved reports, privacy, refunds, AI status, and shop status.', '5a6bd40b2d00a7b78cd9d2352211613d8b666f89666d24410f4fad125d1d9372', '9190ef184d5e42b1f54c96f3193e30b7f2e6ddffe9c14dbfc4708379db229a18', '2026-12-03T22:55:35.397004+00:00', NULL),
  ('/free-calculators', 'en', 'Free Astrology Calculators: Kundli & Numerology | Naksharix', 'Use Naksharix free astrology calculators for Kundli, Match Making, Numerology, Lo Shu Grid, Name Number, Mobile Number, Vehicle Number, Tarot, and more.', '3e118812b04a9f31196df0e3904b9735d5e36d4412642488e9cc04b034e194bb', '886a23c8e5017ead3f47108f40f74d63059593658ad39bff76f45261b87fd58f', '2026-12-03T22:55:35.872677+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/bhakoot-calculator', 'en', 'Bhakoot Calculator | Kundli Matching | Naksharix', 'Check focused Bhakoot score and Moon-sign distance guidance for Kundli matching.', '8a38d79ca51cf4485639fc3f69651becbd9d2239f49886b9629aa34245c22ab8', 'a38d922c6309f49313bc7b19f220036f9435cf41eb7adfc9d828f14181c47e4d', '2026-12-03T22:55:35.843954+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/dasha-calculator', 'en', 'Free Vimshottari Dasha Calculator and Method | Naksharix', 'Explore Vimshottari Mahadasha and Antardasha timelines, the traditional 120-year period sequence, a worked sub-period example, and birth-data limitations.', '43bb178e4e7071e6f79e01f88e15c1df471dd0cc8f1e98b1fcd06d58b850360a', '2e1928783a0f592e926d0d4b8d5f115eb429081097c24749f843b87e8c5678b0', '2026-12-03T22:55:39.796095+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/destiny-number-calculator', 'en', 'Destiny Number Calculator | Bhagyank / Life Path | Naksharix', 'Calculate Destiny Number, Bhagyank, or Life Path number from date of birth.', '4a181cd0e5f43451a05c0096629a74755243579996b444ffe47f1a8d110ea818', 'f632f77f0db62f832d53e52e2329ecf165f6da009db4e3426a57a006b6e89229', '2026-12-03T22:55:39.998567+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/guna-milan-calculator', 'en', 'Guna Milan Calculator: Eight Kootas Explained | Naksharix', 'Calculate the traditional Ashtakoota compatibility score and understand the eight factors, 36-point maximum, birth-data assumptions and important limitations.', 'f0504dc4553c5570cbeabbd8f7bab87fee984d624a5ac37e9b476e72cccddb59', '24c991c7d4d4977fd6be38c78027438169821edbd4bf615d9f48461e67697662', '2026-12-03T22:55:39.782201+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/lagna-calculator', 'en', 'Free Lagna Calculator | Find Your Ascendant | Naksharix', 'Find your Vedic Lagna or Ascendant from complete birth details with focused personality guidance.', 'befb5a2b0954dfb2b0dbdf35befd58c28f1cd1ea25b6a631f0e6b94a01bf71f6', '15d0d89a3a95ee67a94d9faa5432fe400db9b56e1558c85d7318139bba38b433', '2026-12-03T22:55:39.812353+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/lo-shu-grid-calculator', 'en', 'Lo Shu Grid Calculator - Birth Date Guide | Naksharix', 'Create a Lo Shu grid from your date of birth. See present, missing and repeated digits, a worked example and a clear explanation of this numerology method.', 'a9d42f7a352019e7d78fed6db6ccb2adad8b47ba45935984bd77fa952f23dd83', '4c9b072b1f17a9046f96764a2fd8275b784618fc9925cbe12c8fb5bd4fcba9b8', '2026-12-03T22:55:39.820922+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/manglik-calculator', 'en', 'Free Manglik Calculator | Manglik Dosha Check | Naksharix', 'Check Manglik indication from complete birth details with calm relationship guidance.', '2e1bfab34f8065f1e0182a04172682239e4c91c056e53661380ae17e9e2c25b5', '0295627c31500666e82372962459ef8a3d7809923c724383a990fc45db10551a', '2026-12-03T22:55:39.871579+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/marriage-suitability-calculator', 'en', 'Marriage Suitability & Kundli Matching | Naksharix', 'Review focused marriage suitability guidance from existing Naksharix Kundli matching calculations.', '9eccc15ce04755fa923863e6407fce4530a70a6525d3c1df8bf9af96ae1acf7f', 'fc166466690e052082f08a7b1019684e638e9271828977f447997315deb3c2a8', '2026-12-03T22:55:39.855835+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/moon-sign-calculator', 'en', 'Free Moon Sign (Chandra Rashi) Calculator | Naksharix', 'Find your Moon Sign or Chandra Rashi from complete birth details with focused emotional guidance.', '736b3546b13f831121d50546c44c3e08a05bb42c9d5d949f96ff72a54c0d6736', '47ce4953e266e678be4c53d15abb249fcd077a3ee4962da971b07a73c59707a8', '2026-12-03T22:55:43.384632+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/nadi-dosha-calculator', 'en', 'Nadi Dosha Calculator | Kundli Matching | Naksharix', 'Check focused Nadi score and Nadi Dosha guidance from bride and groom birth details.', 'a5d2f971e71b7ed20ec718d574e6a9004492cacb02db75371cd2f8bc7e5aaf10', 'ced62fe431720d8f34cf3b9591e811b45beae710f90d1373c167914b6bf11580', '2026-12-03T22:55:43.532162+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/nakshatra-calculator', 'en', 'Birth Nakshatra Calculator: Method & Pada Guide | Naksharix', 'Find a traditional birth Nakshatra and Pada. Learn why 27 lunar divisions use 13°20′ each, how the four Padas are formed, and why accurate birth details matter.', '1dd8eea54b699bd756d8307ba0177b92da37bed8f72b1c4c3747fab03ef8f1d4', 'c1af3e9b588b2c480a6a9522b902d35d5e554346202d33e49a622fa1c11e5da4', '2026-12-03T22:55:43.362274+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/name-number-calculator', 'en', 'Name Number Calculator: Naamank Method and Example | Naksharix', 'Calculate Naamank from a name and birth date. Understand the A-to-Z 1–9 letter values, a worked name-number example, spelling differences and limitations.', '660803a95ecfa4fd8f1867a8c61d0d29ac8c1e46cec4e8eaa3ac81e8ab806175', '64cc530d20ad48e707847bdd85d0b13b5d2d373bb8955139d7b914bd21c15e39', '2026-12-03T22:55:43.520511+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/personality-number-calculator', 'en', 'Personality Number Calculator | Name Numerology | Naksharix', 'Calculate personality number from full name with focused expression guidance.', '50894b3761f990fff198fb1796a8dd91e0e49e44d5dfd703ee621f88517fd5e6', '7acd10004c8a2fbf338273f8b99da2b3af5ee563e4f7c040e5b08592aae30866', '2026-12-03T22:55:43.584712+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-calculators/yoga-calculator', 'en', 'Free Yoga Calculator | Vedic Kundli Yogas | Naksharix', 'Review focused Vedic Kundli yoga indicators from complete birth details without exaggerated claims.', '9e3d22f30dd2760295a57ffe5c67979afdecf35aaa8c58ac2fa9fc8ad473c679', '1de76ea345bac7a4a7abf29cb3e7a50662b88453ec0adb6bda9ff427a655ca31', '2026-12-03T22:55:47.060448+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/free-kundli', 'en', 'Free Kundli Online: Vedic Birth Chart & Lagna | Naksharix', 'Start a free Janam Kundli with your birth date, time and place. Learn what lagna, rashi, nakshatra and dasha mean before reading a birth chart.', 'af056ef9412578493fb5c269d3036f1cf97a89886a6a3b88580623aa3f2aaf2a', '3940b282c105d311c1e3c739dae0347905a3052ff0d552d17b713d0a68bda2ee', '2026-12-03T22:55:47.185012+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/hi/free-kundli', 'hi', 'फ्री कुंडली – जन्म कुंडली ऑनलाइन हिंदी | Naksharix', 'जन्म तारीख, समय और स्थान की जानकारी से ऑनलाइन फ्री कुंडली बनाएं। ग्रह स्थिति, लग्न, दशा और पंचांग से जुड़े पारंपरिक ज्योतिषीय संकेत समझें।', '6d57249f041e5d247cb32960583044d0d2ac3e901592ececc139e781505bbcdb', '1dfafe05a588dddeec1ebb0ad035d26519349454d1a7f55be8e4747e2ea43412', '2026-12-03T22:55:51.894100+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/hi/kundli-milan', 'hi', 'कुंडली मिलान – विवाह गुण मिलान हिंदी | Naksharix', 'कुंडली मिलान हिंदी में समझें। गुण मिलान, मांगलिक स्थिति और पारंपरिक अनुकूलता के संकेत देखें। परिणामों को रिश्ते का अंतिम निर्णय न मानें।', '8759062e1ce8c8e0612c43984e1489aacda2991b019f2af66e962eb45717ef8f', '1bf85fa6afe75baca65cab968ac95ab97fbbb58b035925cb32d35ba4d1ffcf84', '2026-12-03T22:55:52.111699+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/kundli', 'en', 'Free Kundli Online | Janam Kundali & Vedic Birth Chart | Naksharix', 'Generate a free Vedic Janam Kundli using birth date, time and place. Explore lagna, planetary positions, Navamsa, Dasha and traditional chart interpretations.', 'df2683121b3f8bb2c3d5406b812cb5fc9af80d0286d7117be1279ebc97ef98db', '19d00cae179998bd58f51e5b7e9e9e8a71fd72b9708c999f85ac6c1e35a1f646', '2026-12-03T22:56:06.223073+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/kundli-matching', 'en', 'Kundli Matching: Guna Milan & Manglik Guide | Naksharix', 'Understand Kundli matching, 36-point Ashtakoota Guna Milan, nakshatra and Manglik concepts before using the optional Vedic compatibility calculator.', '9e4a3a984a6f9bc8c80e364dd8a5df863a8dddd1de31ff32e2073d8ebbe80a11', '19f455616dea219961be9bbafa596d8d0779bd9d6bad47218c7b6858dc48a78a', '2026-12-03T22:56:06.116090+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/learn', 'en', 'Learn the Basics of Vedic Astrology | Free Lessons | Naksharix', 'Study beginner-level Kundli, Panchang, Nakshatra, Dasha and responsible astrological interpretation with free Naksharix learning guides.', '01c322dd2f350bc45c14971f019270f2135a4ecb049e884ca08be21b3f461fae', '4711cbf19de69ab334f088a81185ee440bbee5251543ea8572b8e4c98bb674ac', '2026-12-03T22:56:06.145135+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/numerology', 'en', 'Numerology - Life Path, Destiny and Name Numerology | Naksharix', 'Use Naksharix Numerology for life path, destiny, soul urge, personality, name, mobile, vehicle, and daily numerology predictions.', 'b3f761198bafe17a949c6ec7c348acab01695de5574e22e4eb7a061199a5d9a9', '08620fcf87953791f8596a50e93015d2f3581a27df242b400c599d4b93afeac5', '2026-12-03T22:56:11.678129+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/reports', 'en', 'Premium Astrology Reports | Kundli, Match Making, Numerology & Career Reports | Naksharix', 'Explore detailed astrology reports including Kundli, match making, numerology, Lo Shu, career, wealth, love, Sade Sati, Manglik, and transit reports from Naksharix.', '00636fe9f5578c8b2bba1f2b8a6fd68ad36a1bd18554c62a61444d697b6abe9f', '13ac960f68bbce4c4a9c3a6f63c8ba3d5c09f4b436055a6c53dc9f89229c2916', '2026-12-03T22:56:15.639258+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac'),
  ('/zodiac', 'en', 'Zodiac Signs - Astrology Meanings and Horoscope Pages | Naksharix', 'Explore all zodiac signs on Naksharix with astrology meanings, horoscope themes, lucky guidance, kundli context, tarot, numerology, and panchang insights.', 'f8a4efb6c47175c9db4a7caabf56c7fa88bfc838b6f9c9984888ff60d41db62d', '28b49d9613075cea9f07f47cf35d63f2dab83c032d38ef2ff2fd9b33940a5a0d', '2026-12-03T22:56:39.072850+00:00', 'ccb8ca07f5ee412fbb78be00bb0ad42f5c3e9fe95d7fe8b738ce16d1eb60f6ac');
INSERT INTO heading_term VALUES
  ('en', 'are naksharix predictions guaranteed', '/faq'),
  ('en', 'astrology services', '/astrology'),
  ('en', 'bhakoot calculator', '/free-calculators/bhakoot-calculator'),
  ('en', 'calculate your numerology report', '/numerology'),
  ('en', 'destiny number calculator', '/free-calculators/destiny-number-calculator'),
  ('en', 'does naksharix store card or upi credentials', '/faq'),
  ('en', 'explore zodiac signs', '/zodiac'),
  ('en', 'free astrology calculators', '/free-calculators'),
  ('en', 'free dasha calculator', '/free-calculators/dasha-calculator'),
  ('en', 'free kundli generator', '/kundli'),
  ('en', 'free lagna calculator', '/free-calculators/lagna-calculator'),
  ('en', 'free manglik calculator', '/free-calculators/manglik-calculator'),
  ('en', 'free moon sign calculator', '/free-calculators/moon-sign-calculator'),
  ('en', 'free nakshatra calculator', '/free-calculators/nakshatra-calculator'),
  ('en', 'free yoga calculator', '/free-calculators/yoga-calculator'),
  ('en', 'guna milan calculator', '/free-calculators/guna-milan-calculator'),
  ('en', 'horoscope articles', '/blog/category/horoscope'),
  ('en', 'how a birth nakshatra is determined', '/free-calculators/nakshatra-calculator'),
  ('en', 'how an antardasha fits inside a mahadasha', '/free-calculators/dasha-calculator'),
  ('en', 'how are the main birth date numbers calculated', '/numerology'),
  ('en', 'how naksharix calculates a name number', '/free-calculators/name-number-calculator'),
  ('en', 'how the lo shu grid calculator works', '/free-calculators/lo-shu-grid-calculator'),
  ('en', 'how the traditional guna milan system is read', '/kundli-matching'),
  ('en', 'is a name number the same as a lo shu grid', '/numerology'),
  ('en', 'kundli articles', '/blog/category/kundli'),
  ('en', 'kundli generator', '/kundli'),
  ('en', 'lo shu grid calculator', '/free-calculators/lo-shu-grid-calculator'),
  ('en', 'marriage suitability calculator', '/free-calculators/marriage-suitability-calculator'),
  ('en', 'moon sign sun sign ascendant nakshatra and more', '/calculators'),
  ('en', 'nadi dosha calculator', '/free-calculators/nadi-dosha-calculator'),
  ('en', 'naksharix astrology blog', '/blog'),
  ('en', 'nakshatra and rashi are not the same', '/free-calculators/nakshatra-calculator'),
  ('en', 'name number calculator', '/free-calculators/name-number-calculator'),
  ('en', 'name number vs birth date numbers', '/free-calculators/name-number-calculator'),
  ('en', 'numerology articles', '/blog/category/numerology'),
  ('en', 'panchang articles', '/blog/category/panchang'),
  ('en', 'personality number calculator', '/free-calculators/personality-number-calculator'),
  ('en', 'premium astrology reports', '/reports'),
  ('en', 'puja and traditions articles', '/blog/category/puja'),
  ('en', 'spiritual shop guide articles', '/blog/category/shop'),
  ('en', 'standard lo shu number layout', '/free-calculators/lo-shu-grid-calculator'),
  ('en', 'tarot articles', '/blog/category/tarot'),
  ('en', 'traditional mahadasha sequence', '/free-calculators/dasha-calculator'),
  ('en', 'understand the vimshottari dasha timeline', '/free-calculators/dasha-calculator'),
  ('en', 'understand vedic astrology', '/learn'),
  ('en', 'what a vedic birth chart can tell you', '/free-kundli'),
  ('en', 'what is a numerology reading', '/numerology'),
  ('en', 'what is lagna', '/blog/lagna-vs-rashi'),
  ('en', 'what is naksharix', '/about'),
  ('en', 'why each nakshatra has four padas', '/free-calculators/nakshatra-calculator'),
  ('hi', 'ऑनलाइन फ्री जन्म कुंडली', '/hi/free-kundli'),
  ('hi', 'कुंडली मिलान के बारे में आम सवाल', '/hi/kundli-milan'),
  ('hi', 'कुंडली मिलान में कुल कितने गुण होते हैं', '/hi/kundli-milan'),
  ('hi', 'क्या 36 में से एक खास अंक मिलने पर शादी सफल होगी', '/hi/kundli-milan'),
  ('hi', 'क्या जन्म समय के बिना कुंडली बनाई जा सकती है', '/hi/free-kundli'),
  ('hi', 'क्या मांगलिक दोष 36 गुणों का हिस्सा है', '/hi/kundli-milan'),
  ('hi', 'जन्मस्थान कुंडली के लिए जरूरी क्यों है', '/hi/free-kundli'),
  ('hi', 'दो वेबसाइटों पर मेरी कुंडली अलग क्यों है', '/hi/free-kundli');

-- Discard newer, mismatched or withdrawn source/document pairs; never bind a
-- previous observation to a different document. An unrelated page refresh
-- must not block a newly observed canonical page.
CREATE TEMP TABLE verified_heading_page ON COMMIT DROP AS
SELECT p.* FROM heading_page p
LEFT JOIN "PublicSearchSource" s ON s.path=p.path
LEFT JOIN "PublicSearchDocument" d ON d.path=p.path
WHERE (
  p.prior_run IS NOT NULL AND s."runId"=p.prior_run AND s."pageHash"=p.hash
  AND s."checkedAt"<=p.checked AND d."runId"=s."runId" AND d.locale=p.locale
  AND d.title=p.title AND d.summary=p.summary
) OR (
  p.prior_run IS NULL AND s.path IS NULL
);
-- Only admit a locale/term with one destination. Test concurrent published
-- placements and preview alias hashes again at deployment, under the locks.
CREATE TEMP TABLE verified_heading_term ON COMMIT DROP AS
SELECT t.* FROM heading_term t JOIN verified_heading_page p ON p.path=t.path AND p.locale=t.locale
WHERE NOT EXISTS (
  SELECT 1 FROM "PublicSearchPlacement" old WHERE old.locale=t.locale AND old.term=t.term
)
AND NOT EXISTS (
  SELECT 1 FROM "PreviewAnswerAlias" a WHERE a.locale=t.locale
    AND a.key=encode(sha256(convert_to(t.term,'UTF8')),'hex')
);
-- A page with no admitted term needs no new source or result document.
DELETE FROM verified_heading_page p WHERE NOT EXISTS (
  SELECT 1 FROM verified_heading_term t WHERE t.path=p.path
);
INSERT INTO "PublicSearchSource" (path, "runId", "checkedAt", "pageHash")
SELECT path, '93fd148940f0649b49ce30029cfa49dc318f3c7acde9d8509283b194e27bb97c', checked, hash FROM verified_heading_page
WHERE prior_run IS NULL ORDER BY path ON CONFLICT (path) DO NOTHING;
INSERT INTO "PublicSearchDocument" (path, "runId", locale, title, summary, "domHash")
SELECT p.path, s."runId", p.locale, p.title, p.summary, p.dom FROM verified_heading_page p
JOIN "PublicSearchSource" s ON s.path=p.path AND s."pageHash"=p.hash AND s."runId"='93fd148940f0649b49ce30029cfa49dc318f3c7acde9d8509283b194e27bb97c'
WHERE p.prior_run IS NULL ORDER BY p.path ON CONFLICT (path) DO NOTHING;
INSERT INTO "PublicSearchPlacement" (locale, term, path, field)
SELECT t.locale, t.term, t.path, 'heading' FROM verified_heading_term t
JOIN "PublicSearchSource" s ON s.path=t.path
JOIN "PublicSearchDocument" d ON d.path=s.path AND d."runId"=s."runId" AND d.locale=t.locale
ORDER BY t.locale,t.term,t.path ON CONFLICT (locale,term,path) DO NOTHING;
COMMIT;

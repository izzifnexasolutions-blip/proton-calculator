/* Specifications for the variants in public/calculator.html, keyed by their existing storage keys. */
const BROCHURE_VARIANT_SPECS = (() => {
  const section = (title, ...items) => ({ title, items });
  const spec = (displayName, summary, ...sections) => ({ displayName, summary, sections });
  const petrolSummary = (power, torque, gearbox, fourth) => [
    ['KUASA', power], ['TORK', torque], ['TRANSMISI', gearbox], fourth,
  ];
  const turbo = (tank, gearbox, ...features) => section('ENJIN & PRESTASI',
    ['Enjin', 'i-GT 1,499 cc, 4 silinder turbo dengan suntikan terus'],
    ['Kuasa maksimum', '181 PS (133 kW) pada 5,500 rpm'],
    ['Tork maksimum', '290 Nm pada 2,000–3,500 rpm'],
    ['Transmisi', gearbox], ['Tangki', tank], ...features);
  const dimensions = (size, wheelbase, weight, tyres, suspension, ...features) =>
    section('DIMENSI, CASIS & RODA', ['Panjang × Lebar × Tinggi', size],
      ['Jarak roda', wheelbase], ['Berat kerb', weight], ['Tayar', tyres],
      ['Suspensi depan / belakang', suspension], ...features);
  const basicBrakes = 'ABS, EBD, BA, ESC, kawalan cengkaman dan Hill Hold Assist';
  const wirelessPhone = 'Apple CarPlay dan Android Auto tanpa wayar';
  const torsionBeam = 'MacPherson strut / torsion beam';
  const multiLink = 'MacPherson strut / multi-link';

  // All-New Saga, specification matrix on p. 1.
  function saga(name, { premium = false, upgraded = false, weight, seats }) {
    const gearbox = premium ? 'CVT' : '4AT';
    return spec(name, petrolSummary('120 PS', '150 Nm', gearbox, ['BEG UDARA', premium ? '6' : '2']),
      section('ENJIN & PRESTASI',
        ['Enjin', 'i-GT 1,499 cc, 4 silinder DOHC DVVT'],
        ['Kuasa maksimum', '120 PS (88 kW) pada 6,100 rpm'],
        ['Tork maksimum', '150 Nm pada 4,000 rpm'],
        ['Transmisi', premium ? 'CVT automatik' : 'Automatik 4 kelajuan'],
        ['Tangki', '40 L']),
      dimensions('4,390 × 1,690 × 1,525 mm', '2,465 mm', weight,
        upgraded ? '185/55 R15 aloi' : '175/65 R14 aloi', torsionBeam,
        ['Brek depan / belakang', 'Cakera berpengudaraan / dram']),
      section('EKSTERIOR, KABIN & INFOTAINMENT',
        ['Lampu', upgraded ? 'Projektor LED, DRL LED dan lampu automatik Follow Me Home' : 'Projektor LED'],
        ['Tempat duduk', seats],
        ['Meter / unit utama', upgraded ? 'TFT 7 inci / skrin sentuh TFT 9 inci' : 'TFT 7 inci / unit 9 inci dengan butang kapasitif'],
        ['Telefon & audio', upgraded ? wirelessPhone + ', Bluetooth dan 4 pembesar suara' : 'Bluetooth dan 2 pembesar suara'],
        ['Akses', upgraded ? 'Intelligent Entry dan butang hidup enjin' : 'Kunci kawalan jauh dan butang hidup enjin'],
        ...(premium ? [['Tambahan Premium', 'Rim dwi-tona, skirt sisi dan cermin sisi lipat automatik']] : [])),
      section('KESELAMATAN',
        ['Beg udara', premium ? '6 SRS (depan, sisi dan tirai)' : '2 SRS (depan)'],
        ['Brek & kestabilan', basicBrakes],
        ['Parkir', upgraded ? 'Kamera undur, 2 sensor depan dan 2 sensor belakang' : '2 sensor belakang'],
        ...(premium ? [['ADAS', 'AEB, FCW, FDA, IHBC, LDW, LCA, RCW, RCTA dan DOW']] : [])));
  }

  // 2026 S70 combined brochure, Lite and Prime columns on p. 1.
  function s70(name, prime) {
    return spec(name, petrolSummary('120 PS', '150 Nm', 'CVT 8 langkah', ['RUANG BUT', '500 L']),
      section('ENJIN & PRESTASI',
        ['Enjin', 'i-GT 1,499 cc aspirasi semula jadi, 4 silinder DOHC DVVT'],
        ['Suntikan bahan api', 'Port Fuel Injection'],
        ['Kuasa maksimum', '120 PS (88 kW) pada 6,100 rpm'],
        ['Tork maksimum', '150 Nm pada 4,000 rpm'],
        ['Transmisi', 'CVT dengan 8 nisbah simulasi dan mod manual'],
        ['Mod pemanduan', 'Eco, Sport dan Comfort'], ['Tangki', '50 L']),
      dimensions('4,602 × 1,809 × 1,466 mm', '2,627 mm', prime ? '1,281 kg' : '1,269 kg',
        prime ? '205/50 R17 aloi' : '205/55 R16 aloi', torsionBeam,
        ['Ruang but', '500 L'], ['Radius putaran', '5.1 m']),
      section('EKSTERIOR, KABIN & INFOTAINMENT',
        ['Lampu', prime ? 'LED dengan auto Follow Me Home dan DRL LED' : 'Halogen dengan DRL LED'],
        ['Cermin sisi', prime ? 'Elektrik dengan lipatan automatik' : 'Elektrik dengan lipatan manual'],
        ['Kerusi', prime ? 'Leatherette' : 'Fabrik'],
        ['Penyaman udara', prime ? 'Automatik, penapis N95 dan corong belakang' : 'Manual, penapis N95 dan corong belakang'],
        ['Meter / skrin', 'Meter monokrom 3.5 inci / skrin sentuh 8 inci'],
        ['Telefon & audio', wirelessPhone + ', Bluetooth dan 4 pembesar suara'],
        ['Akses', 'Intelligent Entry, butang hidup enjin dan remote start']),
      section('KESELAMATAN',
        ['Beg udara', '6 SRS (depan, sisi dan tirai)'],
        ['Parkir', prime ? 'Kamera undur, 2 sensor depan dan 3 sensor belakang' : 'Kamera undur dan 3 sensor belakang'],
        ['Bantuan pemandu', 'BSD, LCA, RCTA, RCW dan DOW'],
        ['Brek & kestabilan', basicBrakes + ', brek parkir elektrik dan Auto Brake Hold'],
        ['Keselamatan penumpang', 'Rear Seat Reminder, ISOFIX dan top tether']));
  }

  // All-New X50 leaflet, Executive, Premium and Flagship columns on p. 1.
  function x50(name, trim) {
    const flagship = trim === 2;
    const upgraded = trim > 0;
    const tyres = upgraded ? '215/55 R18 aloi' : '215/60 R17 aloi';
    return spec(name, petrolSummary('181 PS', '290 Nm', '7DCT', ['SKRIN', '14.6 inci']),
      turbo('45 L', 'DCT 7 kelajuan', ['Pacuan', '2WD'],
        ['Mod pemanduan', 'Sport, Eco, Comfort dan Adaptive']),
      dimensions('4,380 × 1,795 × 1,609 mm', '2,600 mm', ['1,351 kg', '1,360 kg', '1,378 kg'][trim], tyres, torsionBeam),
      section('EKSTERIOR & KABIN',
        ['Lampu / pengelap', 'Lampu utama automatik LED, DRL LED dan pengelap sensor hujan'],
        ['Tempat duduk', ['Fabrik hitam', 'Leatherette hitam', 'Leatherette hitam / Mulberry Maroon'][trim]],
        ['Penyaman udara', 'Automatik, penapis N95 dan corong belakang'],
        ['Meter', 'TFT 8.88 inci'],
        ...(upgraded ? [['Keselesaan', 'Kerusi pemandu elektrik 6 arah, tailgate elektrik, security tint dan lampu ambien pelbagai warna']] : []),
        ...(flagship ? [['Tambahan Flagship', 'Bumbung panoramik, spoiler sporty dan cermin pandang belakang malap automatik']] : [])),
      section('INFOTAINMENT',
        ['Skrin / audio', '14.6 inci dengan 6 pembesar suara'],
        ['Telefon', wirelessPhone + ' dan Bluetooth'],
        ['Sambungan', 'Arahan suara BM / Inggeris, navigasi dalam talian, PROTON Link, 4G dan Wi-Fi'],
        ...(flagship ? [['Pengecasan telefon', 'Pengecas tanpa wayar']] : [])),
      section('KESELAMATAN & ADAS',
        ['Beg udara', '6 SRS (depan, sisi dan tirai)'],
        ['Brek & kestabilan', basicBrakes + ', Hill Descent Control dan Auto Brake Hold'],
        ['Parkir', [ 'Kamera undur, 2 sensor depan dan 4 sensor belakang',
          'Kamera HD 360° dengan pandangan telus 180°, 2 sensor depan dan 4 sensor belakang',
          'Kamera HD 360° dengan pandangan telus 180°, 6 sensor depan dan 6 sensor belakang' ][trim]],
        ['Amaran sekitar', 'LCA, RCTA, RCW dan DOW'],
        ...(upgraded ? [['ADAS tambahan', 'AEB, FCW, ACC Stop & Go, ICC, LDW, LDP, LCC, TSI, FDA dan IHBC'], ['Tekanan tayar', 'TPMS']] : []),
        ...(flagship ? [['Bantuan parkir', 'Auto Park Assist']] : [])));
  }

  // 2026 X70 brochure, Executive and Premium columns on p. 1.
  function x70(name, premium) {
    return spec(name, petrolSummary('181 PS', '290 Nm', '7DCT', ['KAMERA', '360° HD']),
      turbo('60 L', 'DCT 7 kelajuan dengan mod manual', ['Pacuan', '2WD'], ['Mod pemanduan', 'Normal, Eco dan Sport']),
      dimensions('4,532 × 1,831 × 1,694 mm', '2,670 mm', premium ? '1,585 kg' : '1,575 kg',
        premium ? '225/55 R19 aloi' : '225/60 R18 aloi', multiLink + ' dengan penstabil'),
      section('EKSTERIOR & KABIN',
        ['Lampu / pengelap', 'Lampu automatik LED, DRL LED, lampu kabus belok dan sensor hujan'],
        ['Tailgate', 'Elektrik dengan fungsi Nearby Auto Open'],
        ['Kerusi', 'Leatherette, kerusi depan berpengudaraan dan pelarasan elektrik 6 arah untuk pemandu'],
        ['Penyaman udara', 'Automatik dwi-zon, corong belakang dan penulen udara'],
        ...(premium ? [['Tambahan Premium', 'Stereng Nappa, sokongan lumbar 2 arah, kerusi penumpang elektrik dengan Boss Switch, security tint dan lampu ambien pelbagai warna']] : [])),
      section('INFOTAINMENT',
        ['Skrin / audio', '12.3 inci dan 6 pembesar suara'],
        ['Telefon', wirelessPhone + ' dan Bluetooth'],
        ['Sambungan', 'PROTON Link, 4G, Wi-Fi, navigasi dalam talian dan arahan suara Inggeris']),
      section('KESELAMATAN',
        ['Beg udara', '6 SRS (depan, sisi dan tirai)'],
        ['Parkir', 'Kamera HD 360° dengan pandangan telus 180°, ' + (premium ? '4' : '2') + ' sensor depan dan 4 sensor belakang'],
        ['Brek & kestabilan', basicBrakes + ', Hill Descent Control dan Auto Brake Hold'],
        ...(premium ? [['ADAS', 'AEB, FCW, ACC, LDW, LDP, LCC, LCA, RCTA, RCW, TSI, DOW dan IHBC'], ['Tekanan tayar', 'TPMS']] : [])));
  }

  // 2026 X90 leaflet, Lite, Prime and Prime X columns on p. 1.
  function x90(name, trim) {
    const primeX = trim === 2;
    const upgraded = trim > 0;
    const seats = primeX ? '6 tempat duduk' : '7 tempat duduk';
    return spec(name, petrolSummary('181 PS', '290 Nm', '7DCT', ['KAPASITI', seats]),
      turbo('60 L', 'DCT 7 kelajuan dengan mod manual', ['Pacuan', '2WD'], ['Mod pemanduan', 'Comfort, Eco dan Sport']),
      dimensions('4,830 × 1,900 × 1,764 mm', '2,805 mm', ['1,695 kg', '1,700 kg', '1,675 kg'][trim],
        '225/55 R18 aloi', multiLink + ' dengan penstabil', ['Ruang bagasi', '257 L / 1,011 L baris ketiga lipat / 2,050 L baris kedua dan ketiga lipat']),
      section('EKSTERIOR & KABIN',
        ['Susun atur', seats + (primeX ? ' dengan dua kerusi kapten baris kedua' : ' dengan bangku baris kedua 60:40')],
        ['Tempat duduk', primeX ? 'Kulit Nappa dan ventilasi baris depan serta kedua' : 'Leatherette'],
        ['Lampu', 'Lampu utama LED, DRL LED dan Follow Me Home'],
        ['Penyaman udara', 'Automatik dwi-zon dengan corong untuk baris kedua dan ketiga'],
        ['Meter', upgraded ? '10.3 inci' : '3.5 inci'],
        ...(upgraded ? [['Keselesaan', 'Kerusi pemandu elektrik 6 arah, security tint, lampu utama automatik dan pengelap sensor hujan']] : []),
        ...(primeX ? [['Tambahan Prime X', 'Lumbar 2 arah untuk pemandu dan kerusi penumpang elektrik 4 arah dengan Boss Switch']] : [])),
      section('INFOTAINMENT',
        ['Skrin / audio', '12.3 inci dan 6 pembesar suara'],
        ['Telefon', wirelessPhone + ' dan Bluetooth']),
      section('KESELAMATAN',
        ['Beg udara', '6 SRS (depan, sisi dan tirai)'],
        ['Parkir', upgraded ? 'Kamera HD 360° dengan pandangan telus 180°, 2 sensor depan dan 4 sensor belakang' : 'Kamera undur dan 4 sensor belakang'],
        ['Brek & kestabilan', basicBrakes + ', Hill Descent Control dan Auto Brake Hold'],
        ...(upgraded ? [['Tekanan tayar', 'TPMS']] : []),
        ...(primeX ? [['Kamera perakam', 'Dashcam (DVR)']] : [])));
  }

  // e.MAS 5 August 2026 brochure, p. 10.
  function emas5(name, premium) {
    const power = premium ? '85 kW' : '58 kW';
    const torque = premium ? '150 Nm' : '130 Nm';
    const wltp = premium ? '325 km' : '225 km';
    const battery = premium ? '40.16 kWh' : '30.12 kWh';
    return spec(name, [['KUASA', power], ['TORK', torque], ['JARAK WLTP', wltp], ['BATERI', battery]],
      section('MOTOR & PRESTASI',
        ['Motor / pacuan', 'Motor bersepadu 11-dalam-1, pacuan roda belakang (RWD)'],
        ['Kuasa / tork', power + ' / ' + torque], ['0–50 km/j', premium ? '3.9 saat' : '4.4 saat']),
      section('BATERI & PENGECASAN',
        ['Bateri', 'CATL LFP ' + battery], ['Jarak WLTP', wltp],
        ['Jarak NEDC', premium ? '395 km' : '285 km'],
        ['Pengecasan AC / DC', premium ? '6.6 kW / 71 kW' : '6.6 kW / 53 kW'],
        ['Masa pengecasan DC', '30–80% dalam 21 minit'], ['Vehicle-to-Load', 'V2L']),
      dimensions('4,135 × 1,805 × 1,580 mm', '2,650 mm', premium ? '1,305 kg' : '1,230 kg',
        premium ? '205/60 R16' : '205/65 R15', multiLink,
        ['Ruang bagasi', '375–1,320 L di belakang dan 70 L di depan']),
      section('EKSTERIOR, KABIN & INFOTAINMENT',
        ['Lampu utama', premium ? 'LED automatik dengan Intelligent High Beam Control' : 'Halogen dengan Follow Me Home'],
        ['Tempat duduk / meter', 'Leatherette dan meter LCD 8.8 inci'],
        ['Skrin / audio', '14.6 inci FHD, ATLAS Auto dan ' + (premium ? '6' : '4') + ' pembesar suara'],
        ['Sambungan', 'Apple CarPlay, Android Auto, arahan suara BM / Inggeris, navigasi, peta pengecasan langsung dan aplikasi PROTON e.MAS'],
        ...(premium ? [['Tambahan Premium', 'Bumbung dwi-tona, tailgate elektrik dan stereng leatherette dwi-tona']] : [])),
      section('KESELAMATAN & ADAS',
        ['Beg udara', '6 SRS (depan, sisi dan tirai)'],
        ['Kamera / parkir', premium ? 'Kamera 360° dengan paparan 3D dan sensor belakang' : 'Kamera undur dan sensor belakang'],
        ['Bantuan pemandu', 'BSD, LCW, RCTA, RCW, DOW dan FDA'],
        ['Brek & kestabilan', basicBrakes + ', Hill Descent Control, Auto Hold dan TPMS'],
        ...(premium ? [['ADAS tambahan', 'ACC, AEB, FCW, EBA, LDW dan TSR']] : [])));
  }

  const electricSafety = 'ABS, EBD, BA, ESC, TCS, Auto Brake Hold, Hill Hold, Hill Descent Control dan TPMS';
  // e.MAS 7 2026 brochure, p. 7.
  function emas7(name, plus) {
    const battery = plus ? '68.39 kWh' : '60.22 kWh';
    const wltp = plus ? '450 km' : '410 km';
    return spec(name, [['KUASA', '160 kW'], ['TORK', '320 Nm'], ['JARAK WLTP', wltp], ['BATERI', battery]],
      section('MOTOR & PRESTASI',
        ['Motor', 'Motor bersepadu 12-dalam-1, pacuan roda depan (FWD)'],
        ['Kuasa / tork', '160 kW / 320 Nm'],
        ['0–100 km/j', plus ? '7.6 saat' : '7.1 saat'], ['Kelajuan maksimum', '175 km/j']),
      section('BATERI & PENGECASAN',
        ['Bateri', 'AEGIS Short Blade ' + battery], ['Jarak WLTP', wltp], ['Jarak NEDC', plus ? '525 km' : '470 km'],
        ['Pengecasan AC / DC', plus ? '11 kW / 115 kW' : '11 kW / 100 kW'],
        ['Masa pengecasan DC', '30–80% dalam 20 minit'], ['Perkongsian kuasa', 'V2L dan V2V']),
      dimensions('4,615 × 1,901 × 1,670 mm', '2,750 mm', plus ? '1,815 kg' : '1,765 kg',
        '235/50 R19', multiLink, ['Ruang bagasi', '461–1,877 L']),
      section('EKSTERIOR, KABIN & TEKNOLOGI',
        ['Eksterior', 'Lampu LED automatik, bumbung panoramik dengan peneduh dan tailgate elektrik'],
        ['Paparan', 'Meter 10.2 inci, skrin 15.4 inci 2.5K Flyme Auto dan HUD pada cermin hadapan'],
        ['Kerusi depan', 'Pemandu elektrik 6 arah dengan memori, penumpang elektrik 4 arah dan ventilasi depan'],
        ['Kabin', 'Lampu ambien 256 warna, penapis N95, pengecas telefon tanpa wayar dan 16 pembesar suara Flyme'],
        ['Sambungan', 'Apple CarPlay, Android Auto, 4G, Wi-Fi, peta pengecasan langsung dan aplikasi PROTON e.MAS'],
        ...(plus ? [['Tambahan Premium Plus', 'Fungsi urut untuk kedua-dua kerusi depan, memori dan penyokong kaki untuk penumpang depan']] : [])),
      section('KESELAMATAN & ADAS',
        ['Beg udara', '6 SRS (depan, sisi dan tirai)'],
        ['Parkir', 'Kamera 360° dengan paparan 3D, sensor depan dan belakang'],
        ['Brek & kestabilan', electricSafety],
        ['ADAS Tahap 2', 'ICC, ACC, AEB, FCW, EBA, LDW, LDP, ELKA, RCW, RCTA, RCTB, LCW, BSD, DOW, TSR, LVDA, EMA, FCTA dan ALCA']));
  }

  // e.MAS 7 PHEV brochure, p. 8. Range and fuel figures use the brochure's NEDC cycle.
  function phev(name, trim) {
    const plus = trim === 2;
    const upgraded = trim > 0;
    const battery = plus ? '29.8 kWh' : '18.4 kWh';
    const evRange = plus ? '170 km' : '105 km';
    const totalRange = plus ? '1,065 km' : '1,000 km';
    return spec(name, [['KUASA GABUNGAN', '193 kW'], ['JARAK EV NEDC', evRange],
      ['JARAK GABUNGAN NEDC', totalRange], ['BATERI', battery]],
      section('SISTEM HIBRID & PRESTASI',
        ['Enjin / motor', 'Enjin hibrid 1.5 L 4 silinder (73 kW) dan motor elektrik (160 kW)'],
        ['Kuasa / tork gabungan maks.', '193 kW / 262 Nm'],
        ['Transmisi / pacuan', 'DHT bersepadu 11-dalam-1 / pacuan roda depan (FWD)'],
        ['Mod pemanduan', 'Pure, Hybrid dan Power'],
        ['0–100 km/j', plus ? '8.2 saat' : '8.0 saat'],
        ['Penggunaan bahan api NEDC', plus ? '4.4 L/100 km' : '4.3 L/100 km']),
      section('BATERI, JARAK & PENGECASAN',
        ['Bateri', 'LFP ' + battery], ['Jarak EV / gabungan NEDC', evRange + ' / ' + totalRange],
        ['Pengecasan AC / DC', plus ? '6.6 kW / 60 kW' : '6.6 kW / 30 kW'],
        ['Masa pengecasan DC', plus ? '30–80% dalam ≤16 minit' : '30–80% dalam ≤20 minit'],
        ['Perkongsian kuasa', 'V2L dan V2V']),
      dimensions('4,740 × 1,905 × 1,685 mm', '2,755 mm', ['1,735 kg', '1,760 kg', '1,835 kg'][trim],
        upgraded ? '235/50 R19' : '225/55 R18', multiLink, ['Ruang bagasi / tangki', '528–2,065 L / tangki 51 L']),
      section('EKSTERIOR, KABIN & TEKNOLOGI',
        ['Kerusi / penghawa dingin', 'Leatherette dan penyaman udara automatik dengan penapis N95'],
        ['Paparan / audio', 'Meter 10.2 inci, skrin 15.4 inci 2.5K Flyme Auto dan ' + (upgraded ? '16 pembesar suara Flyme' : '6 pembesar suara')],
        ['Sambungan', 'Apple CarPlay, Android Auto, peta pengecasan langsung dan aplikasi PROTON e.MAS'],
        ...(upgraded ? [['Ciri Premium', 'Jalur lampu depan penuh, tailgate elektrik, kerusi depan elektrik dengan ventilasi dan urutan, HUD, pengecas tanpa wayar dan ambien 256 warna']] : []),
        ...(plus ? [['Tambahan Premium Plus', 'Bumbung panoramik dengan peneduh']] : [])),
      section('KESELAMATAN & ADAS',
        ['Beg udara', upgraded ? '7 SRS termasuk beg udara tengah depan' : '6 SRS (depan, sisi dan tirai)'],
        ['Parkir', upgraded ? 'Kamera 360° dengan paparan 3D, sensor depan dan belakang' : 'Kamera undur dan sensor belakang'],
        ['Brek & kestabilan', electricSafety],
        ['Bantuan pemandu', 'ICC, ACC, AEB, FCW, EBA, LDW, LDP, LVDA dan TSR'],
        ...(upgraded ? [['ADAS tambahan', 'ELKA, RCW, RCTA, RCTB, LCW, BSD dan DOW'], ['Keselamatan penumpang', 'Occupant Detection Alert dan pengesanan penumpang belakang']] : [])));
  }

  return {
    saga_0: saga('1.5 Standard', {weight:'1,055 kg', seats:'Fabrik'}),
    saga_1: saga('1.5 Executive', {upgraded:true, weight:'1,065 kg', seats:'Fabrik bertekstur'}),
    saga_2: saga('1.5 Premium', {premium:true, upgraded:true, weight:'1,085 kg', seats:'Leatherette dwi-tona'}),
    s70_0: s70('1.5 Lite', false),
    s70_1: s70('1.5 Prime', true),
    x50_1: x50('1.5TD Executive', 0),
    x50_2: x50('1.5TD Premium', 1),
    x50_3: x50('1.5TD Flagship', 2),
    x70_1: x70('1.5TD Executive', false),
    x70_2: x70('1.5TD Premium', true),
    x90_0: x90('1.5TD Lite', 0),
    x90_1: x90('1.5TD Prime', 1),
    x90_2: x90('1.5TD Prime X', 2),
    emas5_0: emas5('Prime EV', false),
    emas5_1: emas5('Premium EV', true),
    emas7ev_1: emas7('Premium EV', false),
    emas7ev_2: emas7('Premium Plus EV', true),
    emas7phev_0: phev('PHEV Prime', 0),
    emas7phev_1: phev('PHEV Premium', 1),
    emas7phev_2: phev('PHEV Premium Plus', 2),
  };
})();

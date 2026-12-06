require('dotenv').config();
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const XLSX = require('xlsx');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const User = require('./models/User');
const ProviderProfile = require('./models/ProviderProfile');
const Service = require('./models/Service');
const Booking = require('./models/Booking');
const Payment = require('./models/Payment');
const Review = require('./models/Review');
const SupportRequest = require('./models/SupportRequest');
const Notification = require('./models/Notification');
const Counter = require('./models/Counter');

const DATA_DIR = path.join(__dirname, 'data', 'clean');

const pick = (obj, keys, fallback = '') => {
  if (!obj) return fallback;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') {
      return obj[k];
    }
  }
  return fallback;
};

const readCSV = (filename) => {
  return new Promise((resolve) => {
    const filePath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filePath)) {
      return resolve([]);
    }
    const rows = [];
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => rows.push(row))
      .on('end', () => resolve(rows))
      .on('error', () => resolve([]));
  });
};

const readJSON = (filename) => {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : parsed.providers || parsed.data || [];
  } catch {
    return [];
  }
};

const readXLSX = (filename) => {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) return [];
  try {
    const wb = XLSX.readFile(filePath);
    const firstSheet = wb.SheetNames[0];
    return XLSX.utils.sheet_to_json(wb.Sheets[firstSheet]);
  } catch {
    return [];
  }
};

const normalizeStatus = (raw) => {
  const s = String(raw || '').toLowerCase().trim();
  if (s.includes('accept')) return 'Accepted';
  if (s.includes('way')) return 'On the way';
  if (s.includes('progress')) return 'In Progress';
  if (s.includes('complete')) return 'Completed';
  if (s.includes('cancel')) return 'Cancelled';
  return 'Requested';
};

const seed = async () => {
  await connectDB();
  console.log('Connected to MongoDB. Clearing previous data...');

  await Promise.all([
    User.deleteMany({}),
    ProviderProfile.deleteMany({}),
    Service.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
    Review.deleteMany({}),
    SupportRequest.deleteMany({}),
    Notification.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  // 1. Guaranteed 3 Demo Login Accounts
  const demoCustomer = await User.create({
    name: 'Ayesha Khan',
    email: 'customer@sahulat.pk',
    password: 'Password123',
    role: 'customer',
    phone: '0300-1122334',
    area: 'DHA Phase 6, Karachi',
    walletBalance: 15000,
    externalId: 'CUST-DEMO-1',
  });

  const demoProviderUser = await User.create({
    name: 'Ustad Tariq Mahmood',
    email: 'provider@sahulat.pk',
    password: 'Password123',
    role: 'provider',
    phone: '0321-4455667',
    area: 'Gulshan-e-Iqbal, Karachi',
    walletBalance: 4500,
    externalId: 'PROV-DEMO-1',
  });

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@sahulat.pk').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Password123';
  const adminName = process.env.ADMIN_NAME || 'Maria Amin';

  const demoAdmin = await User.create({
    name: adminName,
    email: adminEmail,
    password: adminPassword,
    role: 'admin',
    phone: '0333-9988776',
    area: 'Head Office, Karachi',
    walletBalance: 0,
  });

  const demoProviderProfile = await ProviderProfile.create({
    user: demoProviderUser._id,
    category: 'Electrician & AC Repair',
    area: 'Gulshan-e-Iqbal, Karachi',
    hourlyRate: 1500,
    bio: 'Certified master technician with 9 years of experience in inverter AC servicing, UPS wiring, and residential electrical panels.',
    experienceYears: 9,
    cnicNumber: '42101-1234567-1',
    documentUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    status: 'verified',
    verifiedAt: new Date(),
    verifiedBy: demoAdmin._id,
    averageRating: 4.9,
    reviewCount: 4,
    externalId: 'PROV-DEMO-1',
  });

  // 2. Customers (from CSV or rich synthetic fallback)
  const customerMap = new Map();
  customerMap.set('CUST-DEMO-1', demoCustomer);

  const csvCustomers = await readCSV('customers.csv');
  if (csvCustomers.length > 0) {
    for (let i = 0; i < csvCustomers.length; i++) {
      const row = csvCustomers[i];
      const extId = String(pick(row, ['customer_id', 'id', 'customerId'], `CUST-${i + 1}`));
      const email = String(
        pick(row, ['email', 'Email'], `customer${i + 1}@sahulat-synthetic.pk`)
      ).toLowerCase();
      if (email === 'customer@sahulat.pk') continue;
      try {
        const created = await User.create({
          name: pick(row, ['name', 'full_name', 'customer_name', 'Name'], `Customer ${i + 1}`),
          email,
          password: 'Password123',
          role: 'customer',
          phone: String(pick(row, ['phone', 'contact', 'Phone'], '0301-0000000')),
          area: pick(row, ['area', 'city_area', 'neighborhood', 'Area'], 'Clifton, Karachi'),
          walletBalance: Number(pick(row, ['wallet_balance', 'walletBalance', 'balance'], 15000)),
          externalId: extId,
        });
        customerMap.set(extId, created);
      } catch {
        // Ignore duplicate
      }
    }
  } else {
    const syntheticCustomers = [
      { name: 'Zainab Tariq', email: 'zainab@sahulat-demo.pk', phone: '0302-4455112', area: 'Gulberg III, Lahore', walletBalance: 12500 },
      { name: 'Bilal Siddiqui', email: 'bilal.s@sahulat-demo.pk', phone: '0331-7788990', area: 'F-10 Markaz, Islamabad', walletBalance: 18400 },
      { name: 'Hina Farooq', email: 'hina@sahulat-demo.pk', phone: '0345-2233445', area: 'Clifton Block 5, Karachi', walletBalance: 9800 },
      { name: 'Usman Ghani', email: 'usman@sahulat-demo.pk', phone: '0323-9900112', area: 'Johar Town, Lahore', walletBalance: 15000 },
      { name: 'Sana Mir', email: 'sana@sahulat-demo.pk', phone: '0312-6655443', area: 'Bahria Town, Islamabad', walletBalance: 22000 },
    ];
    for (let i = 0; i < syntheticCustomers.length; i++) {
      const c = await User.create({
        ...syntheticCustomers[i],
        password: 'Password123',
        role: 'customer',
        externalId: `CUST-SYN-${i + 1}`,
      });
      customerMap.set(`CUST-SYN-${i + 1}`, c);
    }
  }

  // 3. Providers (from JSON/CSV or rich synthetic fallback)
  const providerProfileMap = new Map();
  providerProfileMap.set('PROV-DEMO-1', demoProviderProfile);

  const jsonProviders = readJSON('providers.json');
  const csvProviders = await readCSV('providers.csv');
  const availabilityRows = await readCSV('provider_availability.csv');
  const combinedProviders = jsonProviders.length > 0 ? jsonProviders : csvProviders;

  if (combinedProviders.length > 0) {
    for (let i = 0; i < combinedProviders.length; i++) {
      const row = combinedProviders[i];
      const extId = String(pick(row, ['provider_id', 'id', 'providerId'], `PROV-${i + 1}`));
      const email = String(
        pick(row, ['email', 'Email'], `provider${i + 1}@sahulat-synthetic.pk`)
      ).toLowerCase();
      if (email === 'provider@sahulat.pk') continue;
      try {
        const pUser = await User.create({
          name: pick(row, ['name', 'full_name', 'provider_name', 'Name'], `Provider ${i + 1}`),
          email,
          password: 'Password123',
          role: 'provider',
          phone: String(pick(row, ['phone', 'contact', 'Phone'], '0322-0000000')),
          area: pick(row, ['area', 'service_area', 'neighborhood', 'Area'], 'Johar Town, Lahore'),
          walletBalance: 0,
          externalId: extId,
        });
        const rawStatus = String(pick(row, ['verification_status', 'status', 'verified'], 'verified')).toLowerCase();
        let status = 'verified';
        if (rawStatus === 'pending' || rawStatus === 'false') status = 'pending';
        else if (rawStatus === 'rejected') status = 'rejected';

        const availForProv = availabilityRows
          .filter((a) => String(pick(a, ['provider_id', 'providerId', 'id'])) === extId)
          .map((a) => ({
            day: pick(a, ['day', 'weekday'], 'Monday'),
            slots: String(pick(a, ['slots', 'time_slots'], '09:00 AM|11:00 AM|02:00 PM'))
              .split(/[|,;]/)
              .map((s) => s.trim())
              .filter(Boolean),
            isAvailable: String(pick(a, ['is_available', 'available'], 'true')).toLowerCase() !== 'false',
          }));

        const profile = await ProviderProfile.create({
          user: pUser._id,
          category: pick(row, ['category', 'service_category', 'specialty', 'Category'], 'Home Cleaning'),
          area: pick(row, ['area', 'service_area', 'neighborhood', 'Area'], 'Gulberg, Lahore'),
          hourlyRate: Number(pick(row, ['hourly_rate', 'rate', 'price', 'hourlyRate'], 1200)),
          bio: pick(row, ['bio', 'description', 'about'], 'Background-verified Sahulat specialist.'),
          experienceYears: Number(pick(row, ['experience_years', 'experience'], 4)),
          cnicNumber: String(pick(row, ['cnic', 'cnic_number'], '42201-9876543-1')),
          documentUrl: pick(row, ['document_url', 'documentUrl'], 'https://res.cloudinary.com/demo/image/upload/sample.jpg'),
          status,
          verifiedAt: status === 'verified' ? new Date() : null,
          verifiedBy: status === 'verified' ? demoAdmin._id : null,
          averageRating: Number(pick(row, ['rating', 'average_rating'], 4.7)),
          reviewCount: Number(pick(row, ['review_count', 'reviews'], 3)),
          ...(availForProv.length > 0 ? { availability: availForProv } : {}),
          externalId: extId,
        });
        providerProfileMap.set(extId, profile);
      } catch {
        // Ignore duplicate
      }
    }
  } else {
    const syntheticProviders = [
      {
        name: 'Sister Sadia Naz',
        email: 'sadia.nurse@sahulat-demo.pk',
        phone: '0300-8877661',
        area: 'DHA Phase 6, Karachi',
        category: 'Health & Care',
        hourlyRate: 2200,
        experienceYears: 7,
        cnicNumber: '42301-4455667-2',
        bio: 'PMDC registered home care nurse specializing in elderly vitals monitoring, IV drips, and post-operative recovery.',
        status: 'verified',
        averageRating: 4.9,
        reviewCount: 6,
      },
      {
        name: 'Kamran CleanCrew',
        email: 'kamran.clean@sahulat-demo.pk',
        phone: '0321-3344551',
        area: 'Clifton Block 5, Karachi',
        category: 'Home Cleaning',
        hourlyRate: 1400,
        experienceYears: 5,
        cnicNumber: '42201-7788991-3',
        bio: 'Deep sofa sanitization, kitchen degreasing, and full apartment cleaning with eco-safe solutions.',
        status: 'verified',
        averageRating: 4.8,
        reviewCount: 5,
      },
      {
        name: 'Ustad Farhan Plumber',
        email: 'farhan.plumb@sahulat-demo.pk',
        phone: '0333-5544332',
        area: 'Gulberg III, Lahore',
        category: 'Plumbing & Sanitary',
        hourlyRate: 1200,
        experienceYears: 8,
        cnicNumber: '35202-1122334-5',
        bio: 'Water pump installation, geyser repair, concealed pipe leakage detection, and sanitary fittings.',
        status: 'verified',
        averageRating: 4.7,
        reviewCount: 4,
      },
      {
        name: 'Ms. Mariam Raza',
        email: 'mariam.tutor@sahulat-demo.pk',
        phone: '0345-1199882',
        area: 'F-10 Markaz, Islamabad',
        category: 'Tutoring',
        hourlyRate: 2000,
        experienceYears: 6,
        cnicNumber: '61101-2233445-6',
        bio: 'MPhil Mathematics & Physics specialist offering personalized O/A Level and Matric home tutoring.',
        status: 'verified',
        averageRating: 5.0,
        reviewCount: 8,
      },
      {
        name: 'Dr. Hamza Physio',
        email: 'hamza.physio@sahulat-demo.pk',
        phone: '0311-7766551',
        area: 'Johar Town, Lahore',
        category: 'Health & Care',
        hourlyRate: 2500,
        experienceYears: 5,
        cnicNumber: '35201-6655443-1',
        bio: 'DPT certified physiotherapist for back pain, sports injury rehab, and stroke mobility therapy at home.',
        status: 'verified',
        averageRating: 4.8,
        reviewCount: 3,
      },
      {
        name: 'Nadeem Appliances Pro',
        email: 'nadeem.tech@sahulat-demo.pk',
        phone: '0301-2211445',
        area: 'Bahria Town, Islamabad',
        category: 'Appliance Repair',
        hourlyRate: 1300,
        experienceYears: 10,
        cnicNumber: '61101-9988771-9',
        bio: 'Automatic washing machine, refrigerator PCB, and microwave inverter specialist.',
        status: 'verified',
        averageRating: 4.6,
        reviewCount: 4,
      },
      {
        name: 'Bilal Ahmed (Pending)',
        email: 'pending.provider@sahulat.pk',
        phone: '0345-5566778',
        area: 'F-10 Markaz, Islamabad',
        category: 'Plumbing & Sanitary',
        hourlyRate: 1100,
        experienceYears: 4,
        cnicNumber: '61101-7766554-3',
        bio: 'Sanitary and geyser technician awaiting Admin document verification.',
        status: 'pending',
        averageRating: 0,
        reviewCount: 0,
      },
      {
        name: 'Rashid Solar & UPS (Pending)',
        email: 'rashid.pending@sahulat-demo.pk',
        phone: '0324-6677889',
        area: 'North Nazimabad, Karachi',
        category: 'Electrician & AC Repair',
        hourlyRate: 1600,
        experienceYears: 6,
        cnicNumber: '42101-5566778-7',
        bio: 'Hybrid solar inverter setup and lithium battery wiring expert.',
        status: 'pending',
        averageRating: 0,
        reviewCount: 0,
      },
    ];

    for (let i = 0; i < syntheticProviders.length; i++) {
      const sp = syntheticProviders[i];
      const pUser = await User.create({
        name: sp.name,
        email: sp.email,
        password: 'Password123',
        role: 'provider',
        phone: sp.phone,
        area: sp.area,
        walletBalance: sp.status === 'verified' ? 3000 : 0,
        externalId: `PROV-SYN-${i + 1}`,
      });

      const prof = await ProviderProfile.create({
        user: pUser._id,
        category: sp.category,
        area: sp.area,
        hourlyRate: sp.hourlyRate,
        bio: sp.bio,
        experienceYears: sp.experienceYears,
        cnicNumber: sp.cnicNumber,
        documentUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
        status: sp.status,
        verifiedAt: sp.status === 'verified' ? new Date() : null,
        verifiedBy: sp.status === 'verified' ? demoAdmin._id : null,
        averageRating: sp.averageRating,
        reviewCount: sp.reviewCount,
        externalId: `PROV-SYN-${i + 1}`,
      });
      providerProfileMap.set(`PROV-SYN-${i + 1}`, prof);
    }
  }

  // 4. Services (from CSV or 8 default services)
  const serviceMap = new Map();
  const csvServices = await readCSV('services.csv');
  if (csvServices.length > 0) {
    for (let i = 0; i < csvServices.length; i++) {
      const row = csvServices[i];
      const extId = String(pick(row, ['service_id', 'id', 'serviceId'], `SVC-${i + 1}`));
      const svc = await Service.create({
        title: pick(row, ['title', 'service_name', 'name', 'Title'], `Home Service ${i + 1}`),
        titleUrdu: pick(row, ['title_urdu', 'urdu_name'], 'گھریلو سروس'),
        category: pick(row, ['category', 'Category'], 'Home Services'),
        description: pick(row, ['description', 'details'], 'Trusted doorstep service across Pakistan.'),
        basePrice: Number(pick(row, ['base_price', 'price', 'rate', 'basePrice'], 1200)),
        estimatedDurationMins: Number(pick(row, ['duration_mins', 'duration'], 60)),
        externalId: extId,
      });
      serviceMap.set(extId, svc);
    }
  } else {
    const defaultServices = [
      { title: 'Inverter AC Master Service', titleUrdu: 'اے سی سروس', category: 'Electrician & AC Repair', basePrice: 1800, estimatedDurationMins: 90, description: 'Complete indoor/outdoor coil jet wash and gas pressure check.' },
      { title: 'Home Health Nurse Visit', titleUrdu: 'ہوم نرسنگ', category: 'Health & Care', basePrice: 2200, estimatedDurationMins: 60, description: 'Qualified nurse visit for vitals, drips, and post-op care.' },
      { title: 'Full Home Deep Cleaning', titleUrdu: 'گھر کی صفائی', category: 'Home Cleaning', basePrice: 3500, estimatedDurationMins: 180, description: 'Kitchen, washroom, and floor sanitization with eco-safe supplies.' },
      { title: 'Leakage & Motor Repair', titleUrdu: 'پلمبنگ مرمت', category: 'Plumbing & Sanitary', basePrice: 1200, estimatedDurationMins: 60, description: 'Water motor installation, pipe leakage sealing, and geyser service.' },
      { title: 'O/A Level Home Tutoring', titleUrdu: 'ہوم ٹیوشن', category: 'Tutoring', basePrice: 2000, estimatedDurationMins: 90, description: '1-on-1 STEM and English tutoring session at your doorstep.' },
      { title: 'Physiotherapy Session', titleUrdu: 'فزیوتھراپی', category: 'Health & Care', basePrice: 2500, estimatedDurationMins: 60, description: 'Certified physiotherapist mobility and pain relief session.' },
      { title: 'Washing Machine & Fridge Repair', titleUrdu: 'آلات کی مرمت', category: 'Appliance Repair', basePrice: 1300, estimatedDurationMins: 75, description: 'Automatic washer drum, PCB, and cooling diagnostics.' },
      { title: 'UPS & Distribution Board Setup', titleUrdu: 'یو پی ایس وائرنگ', category: 'Electrician & AC Repair', basePrice: 1500, estimatedDurationMins: 90, description: 'Safe inverter load separation and breaker panel inspection.' },
    ];
    for (const s of defaultServices) {
      const svc = await Service.create(s);
      serviceMap.set(svc._id.toString(), svc);
    }
  }

  // 5. Bookings (from CSV or 12 rich synthetic bookings across all statuses)
  const allCustomers = Array.from(customerMap.values());
  const allVerifiedProfiles = await ProviderProfile.find({ status: 'verified' }).populate('user');
  const allServices = await Service.find();

  const bookingMap = new Map();
  let maxSeq = 0;

  const csvBookings = await readCSV('bookings.csv');
  if (csvBookings.length > 0) {
    for (let i = 0; i < csvBookings.length; i++) {
      const row = csvBookings[i];
      maxSeq += 1;
      const trackingNumber = `SH-2026-${String(maxSeq).padStart(4, '0')}`;
      const extId = String(pick(row, ['booking_id', 'id'], trackingNumber));

      const customer = customerMap.get(String(pick(row, ['customer_id', 'customerId'], ''))) || allCustomers[i % allCustomers.length];
      const prof = providerProfileMap.get(String(pick(row, ['provider_id', 'providerId'], ''))) || allVerifiedProfiles[i % allVerifiedProfiles.length];
      const svc = serviceMap.get(String(pick(row, ['service_id', 'serviceId'], ''))) || allServices[i % allServices.length];
      if (!customer || !prof) continue;

      const status = normalizeStatus(pick(row, ['status', 'booking_status'], 'Completed'));
      const amount = Number(pick(row, ['amount', 'price', 'total'], svc?.basePrice || prof.hourlyRate || 1500));

      const history = [
        { status: 'Requested', updatedBy: customer._id, updatedByName: customer.name, role: 'customer', note: 'Booking submitted', timestamp: new Date(Date.now() - 86400000) },
      ];
      if (status !== 'Requested') {
        history.push({ status, updatedBy: prof.user._id || prof.user, updatedByName: prof.user?.name || 'Provider', role: 'provider', note: `Updated to ${status}`, timestamp: new Date() });
      }

      const booking = await Booking.create({
        trackingNumber,
        customer: customer._id,
        provider: prof.user._id || prof.user,
        providerProfile: prof._id,
        service: svc?._id || null,
        serviceTitle: pick(row, ['service_title', 'service_name'], svc?.title || prof.category),
        category: pick(row, ['category'], svc?.category || prof.category),
        area: pick(row, ['area'], customer.area || prof.area),
        address: pick(row, ['address'], 'House 14-B, Street 5, ' + (customer.area || 'Karachi')),
        scheduledDate: pick(row, ['scheduled_date', 'date'], '2026-12-07'),
        scheduledSlot: pick(row, ['scheduled_slot', 'slot', 'time'], '11:00 AM'),
        amount,
        status,
        paymentStatus: status === 'Completed' ? 'paid' : 'unpaid',
        statusHistory: history,
        externalId: extId,
      });
      bookingMap.set(extId, booking);
    }
  } else {
    const sampleStatuses = [
      'Completed',
      'Completed',
      'Completed',
      'Completed',
      'Completed',
      'Completed',
      'In Progress',
      'On the way',
      'Accepted',
      'Requested',
      'Requested',
      'Cancelled',
    ];
    const slots = ['09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM', '06:00 PM'];
    const sampleReviews = [
      'Extremely punctual and cleaned up neatly after the AC service. Highly recommended!',
      'Very polite and caring home nurse, checked vitals carefully and explained everything.',
      'Deep cleaned our kitchen and washrooms thoroughly. Worth every rupee.',
      'Fixed our water motor leakage within 30 minutes without extra hidden charges.',
      'Great O-Level Physics tutor, my son understood kinematics in the first session.',
      'Professional diagnostic and quick washer repair. Sahulat Wallet payment was seamless.',
    ];

    let receiptSeq = 0;

    for (let i = 0; i < sampleStatuses.length; i++) {
      maxSeq += 1;
      const trackingNumber = `SH-2026-${String(maxSeq).padStart(4, '0')}`;
      const customer = allCustomers[i % allCustomers.length];
      const prof = allVerifiedProfiles[i % allVerifiedProfiles.length];
      const matchingSvc = allServices.find((s) => s.category === prof.category) || allServices[i % allServices.length];
      const targetStatus = sampleStatuses[i];
      const amount = matchingSvc?.basePrice || prof.hourlyRate;

      const history = [
        {
          status: 'Requested',
          updatedBy: customer._id,
          updatedByName: customer.name,
          role: 'customer',
          note: 'Booking requested via Sahulat App',
          timestamp: new Date(Date.now() - (12 - i) * 7200000),
        },
      ];

      const chain = ['Accepted', 'On the way', 'In Progress', 'Completed'];
      if (targetStatus === 'Cancelled') {
        history.push({
          status: 'Cancelled',
          updatedBy: customer._id,
          updatedByName: customer.name,
          role: 'customer',
          note: 'Schedule changed by customer',
          timestamp: new Date(Date.now() - 3600000),
        });
      } else if (targetStatus !== 'Requested') {
        const stopIdx = chain.indexOf(targetStatus);
        for (let k = 0; k <= stopIdx; k++) {
          history.push({
            status: chain[k],
            updatedBy: prof.user._id,
            updatedByName: prof.user.name,
            role: 'provider',
            note: `Status moved to ${chain[k]}`,
            timestamp: new Date(Date.now() - (stopIdx - k + 1) * 1800000),
          });
        }
      }

      const isPaid = targetStatus === 'Completed';
      const booking = await Booking.create({
        trackingNumber,
        customer: customer._id,
        provider: prof.user._id,
        providerProfile: prof._id,
        service: matchingSvc?._id || null,
        serviceTitle: matchingSvc?.title || `${prof.category} Visit`,
        category: prof.category,
        area: customer.area,
        address: `House ${12 + i * 3}, Street ${i + 1}, ${customer.area}`,
        scheduledDate: i < 6 ? '2026-12-06' : '2026-12-07',
        scheduledSlot: slots[i % slots.length],
        amount,
        status: targetStatus,
        paymentStatus: isPaid ? 'paid' : 'unpaid',
        isReviewed: isPaid,
        statusHistory: history,
      });

      bookingMap.set(trackingNumber, booking);

      if (isPaid) {
        receiptSeq += 1;
        await Payment.create({
          booking: booking._id,
          customer: customer._id,
          provider: prof.user._id,
          amount,
          method: 'Sahulat Wallet',
          idempotencyKey: `SEED-IDEM-${String(receiptSeq).padStart(4, '0')}`,
          receiptNumber: `RCP-2026-${String(receiptSeq).padStart(4, '0')}`,
          status: 'completed',
          paidAt: new Date(Date.now() - (6 - receiptSeq) * 3600000),
        });

        await Review.create({
          booking: booking._id,
          customer: customer._id,
          provider: prof.user._id,
          providerProfile: prof._id,
          rating: receiptSeq % 2 === 0 ? 5 : 4,
          comment: sampleReviews[(receiptSeq - 1) % sampleReviews.length],
        });
      }
    }

    await Counter.findByIdAndUpdate('receipt_2026', { seq: receiptSeq }, { upsert: true });
  }

  // 6. Seed Payments from CSV (if CSVs were present)
  const csvPayments = await readCSV('payments.csv');
  let rSeq = await Counter.findById('receipt_2026').then((c) => c?.seq || 0);
  for (let i = 0; i < csvPayments.length; i++) {
    const row = csvPayments[i];
    const booking = bookingMap.get(String(pick(row, ['booking_id', 'bookingId'], '')));
    if (!booking) continue;
    if (await Payment.findOne({ booking: booking._id })) continue;
    rSeq += 1;
    await Payment.create({
      booking: booking._id,
      customer: booking.customer,
      provider: booking.provider,
      amount: Number(pick(row, ['amount'], booking.amount)),
      method: 'Sahulat Wallet',
      idempotencyKey: String(pick(row, ['idempotency_key', 'payment_id', 'id'], `SEED-PAY-${i + 1}`)),
      receiptNumber: `RCP-2026-${String(rSeq).padStart(4, '0')}`,
      status: 'completed',
    });
    booking.paymentStatus = 'paid';
    await booking.save();
  }
  await Counter.findByIdAndUpdate('receipt_2026', { seq: rSeq }, { upsert: true });

  // 7. Seed Reviews from CSV (if CSVs were present)
  const csvReviews = await readCSV('reviews.csv');
  for (let i = 0; i < csvReviews.length; i++) {
    const row = csvReviews[i];
    const booking = bookingMap.get(String(pick(row, ['booking_id', 'bookingId'], '')));
    if (!booking) continue;
    if (await Review.findOne({ booking: booking._id })) continue;
    await Review.create({
      booking: booking._id,
      customer: booking.customer,
      provider: booking.provider,
      providerProfile: booking.providerProfile,
      rating: Math.min(5, Math.max(1, Number(pick(row, ['rating', 'stars'], 5)))),
      comment: pick(row, ['comment', 'review', 'feedback'], 'Punctual and professional service!'),
    });
    booking.isReviewed = true;
    await booking.save();
  }

  // 8. Seed Support Requests (from XLSX or rich fallback)
  const xlsxRequests = readXLSX('customer_requests.xlsx');
  if (xlsxRequests.length > 0) {
    for (const row of xlsxRequests) {
      await SupportRequest.create({
        customerName: pick(row, ['customer_name', 'name', 'Customer'], 'Sahulat User'),
        customerEmail: pick(row, ['email', 'Email'], 'support@sahulat.pk'),
        category: pick(row, ['category', 'Category', 'type'], 'Booking Support'),
        area: pick(row, ['area', 'city', 'Area'], 'Karachi'),
        subject: pick(row, ['subject', 'issue', 'title'], 'Service Inquiry'),
        message: pick(row, ['message', 'description', 'details'], 'Requesting callback from Sahulat Care.'),
        status: String(pick(row, ['status'], 'open')).toLowerCase().includes('resolv') ? 'resolved' : 'open',
      });
    }
  } else {
    await SupportRequest.create([
      {
        customerName: 'Ayesha Khan',
        customerEmail: 'customer@sahulat.pk',
        customerUser: demoCustomer._id,
        category: 'Wallet & Receipts',
        area: 'DHA Phase 6, Karachi',
        subject: 'PDF Receipt for SH-2026-0001',
        message: 'Confirmed QR receipt works nicely; sharing positive feedback for Ustad Tariq.',
        status: 'resolved',
      },
      {
        customerName: 'Zainab Tariq',
        customerEmail: 'zainab@sahulat-demo.pk',
        category: 'Health & Care',
        area: 'Gulberg III, Lahore',
        subject: 'Female nurse slot for Sunday morning',
        message: 'Checking if Sister Sadia or another female nurse has 9 AM availability this Sunday.',
        status: 'open',
      },
      {
        customerName: 'Bilal Siddiqui',
        customerEmail: 'bilal.s@sahulat-demo.pk',
        category: 'Tutoring',
        area: 'F-10 Markaz, Islamabad',
        subject: 'Weekly recurring tutoring package',
        message: 'Interested in booking Ms. Mariam Raza for 4 days a week O-Level Physics sessions.',
        status: 'in_review',
      },
      {
        customerName: 'Hina Farooq',
        customerEmail: 'hina@sahulat-demo.pk',
        category: 'Home Cleaning',
        area: 'Clifton Block 5, Karachi',
        subject: 'Eco-safe supplies confirmation',
        message: 'Need assurance that pet-safe cleaning agents are used during deep sofa cleaning.',
        status: 'open',
      },
      {
        customerName: 'Usman Ghani',
        customerEmail: 'usman@sahulat-demo.pk',
        category: 'Appliance Repair',
        area: 'Johar Town, Lahore',
        subject: 'Reschedule washing machine checkup',
        message: 'Need to shift my booking from 4:00 PM to 6:00 PM tomorrow.',
        status: 'resolved',
      },
    ]);
  }

  await Counter.findByIdAndUpdate('booking_2026', { seq: maxSeq }, { upsert: true });

  await Notification.create([
    {
      recipient: demoCustomer._id,
      title: 'Welcome to Sahulat Wallet',
      message: 'PKR 15,000 starter balance is active in your Sahulat Wallet for instant bookings.',
      type: 'system',
    },
    {
      recipient: demoProviderUser._id,
      title: 'Verified Provider Badge Active',
      message: 'Your Sahulat profile is verified. New customer job alerts will appear here in real time.',
      type: 'verification',
    },
  ]);

  console.log('Sahulat database seeded successfully!');
  console.log('Demo Accounts (Password: Password123):');
  console.log('  Customer: customer@sahulat.pk');
  console.log('  Provider: provider@sahulat.pk');
  console.log(`  Admin:    ${adminEmail} (${adminName})`);
  await mongoose.connection.close();
  process.exit(0);
};

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
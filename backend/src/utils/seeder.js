require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Customer = require('../models/Customer');
const InsuranceProduct = require('../models/InsuranceProduct');
const Vehicle = require('../models/Vehicle');
const Garage = require('../models/Garage');

const seed = async () => {
  await connectDB();
  console.log('Connected to DB, seeding...');

  // Clear
  await Promise.all([User.deleteMany(), Customer.deleteMany(), InsuranceProduct.deleteMany(), Vehicle.deleteMany(), Garage.deleteMany()]);

  // Create admin
  const admin = await User.create({ firstName: 'System', lastName: 'Admin', email: 'admin@smartcar.com', password: 'Admin@1234', role: 'admin', phone: '+251911000001' });

  // Create employees
  const agent = await User.create({ firstName: 'Abebe', lastName: 'Girma', email: 'agent@smartcar.com', password: 'Agent@1234', role: 'agent', phone: '+251911000002' });
  const underwriter = await User.create({ firstName: 'Tigist', lastName: 'Bekele', email: 'underwriter@smartcar.com', password: 'Under@1234', role: 'underwriter', phone: '+251911000003' });
  const claimsOfficer = await User.create({ firstName: 'Samuel', lastName: 'Tesfaye', email: 'claims@smartcar.com', password: 'Claims@1234', role: 'claims_officer', phone: '+251911000004' });
  const assessor = await User.create({ firstName: 'Hana', lastName: 'Alemu', email: 'assessor@smartcar.com', password: 'Assess@1234', role: 'assessor', phone: '+251911000005' });
  const finance = await User.create({ firstName: 'Dawit', lastName: 'Mekonnen', email: 'finance@smartcar.com', password: 'Finance@1234', role: 'finance_officer', phone: '+251911000006' });
  const manager = await User.create({ firstName: 'Meron', lastName: 'Haile', email: 'manager@smartcar.com', password: 'Manage@1234', role: 'manager', phone: '+251911000007' });

  // Create customers
  const customer1 = await User.create({ firstName: 'Yonas', lastName: 'Tadesse', email: 'customer1@test.com', password: 'Cust@1234', role: 'customer', phone: '+251922111001' });
  const customer2 = await User.create({ firstName: 'Bethlehem', lastName: 'Solomon', email: 'customer2@test.com', password: 'Cust@1234', role: 'customer', phone: '+251922111002' });

  await Customer.create({ user: customer1._id, nationalId: 'ETH001001', gender: 'male', address: { city: 'Addis Ababa', region: 'Addis Ababa', country: 'Ethiopia' } });
  await Customer.create({ user: customer2._id, nationalId: 'ETH001002', gender: 'female', address: { city: 'Dire Dawa', region: 'Dire Dawa', country: 'Ethiopia' } });

  // Create insurance products
  const thirdParty = await InsuranceProduct.create({
    name: 'Third Party Liability',
    type: 'third_party',
    description: 'Covers liability to third parties for bodily injury and property damage caused by the insured vehicle.',
    baseRate: 2.5,
    minPremium: 1500,
    deductibleRate: 0,
    minDeductible: 0,
    validityPeriod: 365,
    coverageDetails: [
      { coverageType: 'Third Party Bodily Injury', description: 'Covers medical expenses of injured third parties', limit: 500000 },
      { coverageType: 'Third Party Property Damage', description: 'Covers damage to third party property', limit: 200000 },
    ],
    exclusions: ['Own vehicle damage', 'Driver injuries', 'Intentional damage'],
    isActive: true,
    createdBy: admin._id,
  });

  const comprehensive = await InsuranceProduct.create({
    name: 'Comprehensive Motor Insurance',
    type: 'comprehensive',
    description: 'Full coverage including own damage, theft, fire, and third-party liability.',
    baseRate: 4.5,
    minPremium: 5000,
    deductibleRate: 5,
    minDeductible: 2000,
    validityPeriod: 365,
    coverageDetails: [
      { coverageType: 'Own Damage', description: 'Covers repair or replacement of your own vehicle', limit: 2000000 },
      { coverageType: 'Theft', description: 'Covers vehicle theft', limit: 2000000 },
      { coverageType: 'Fire', description: 'Covers damage caused by fire', limit: 2000000 },
      { coverageType: 'Third Party Bodily Injury', description: 'Covers injuries to third parties', limit: 1000000 },
      { coverageType: 'Third Party Property Damage', description: 'Covers damage to third party property', limit: 500000 },
    ],
    exclusions: ['Racing', 'Driving under influence', 'War and civil unrest', 'Mechanical breakdown'],
    isActive: true,
    createdBy: admin._id,
  });

  // Create vehicles
  await Vehicle.create({ owner: customer1._id, registrationNumber: 'AA-12345', manufacturer: 'Toyota', model: 'Corolla', year: 2020, vehicleType: 'sedan', estimatedValue: 1200000, color: 'White', fuelType: 'petrol', verificationStatus: 'verified', verifiedBy: underwriter._id, verifiedAt: new Date(), registeredBy: customer1._id });
  await Vehicle.create({ owner: customer2._id, registrationNumber: 'DD-54321', manufacturer: 'Hyundai', model: 'Tucson', year: 2019, vehicleType: 'suv', estimatedValue: 1800000, color: 'Silver', fuelType: 'diesel', verificationStatus: 'verified', verifiedBy: underwriter._id, verifiedAt: new Date(), registeredBy: customer2._id });

  // Create authorized garages (FR-083)
  await Garage.insertMany([
    { name: 'Addis Auto Service Center', address: 'Bole Sub-City, Addis Ababa', city: 'Addis Ababa', phone: '+251116123456', email: 'addisauto@example.com', contactPerson: 'Tesfaye Girma', isAuthorized: true, specializations: ['Body Repair', 'Painting', 'Engine'] },
    { name: 'Capital Motors Garage', address: 'Kirkos Sub-City, Addis Ababa', city: 'Addis Ababa', phone: '+251116234567', email: 'capitalmotors@example.com', contactPerson: 'Hiwot Bekele', isAuthorized: true, specializations: ['Mechanical', 'Electrical', 'Suspension'] },
    { name: 'National Auto Workshop', address: 'Kolfe Keraniyo, Addis Ababa', city: 'Addis Ababa', phone: '+251116345678', email: 'nationalauto@example.com', contactPerson: 'Dawit Solomon', isAuthorized: true, specializations: ['Accident Repair', 'Bodywork', 'Glass Replacement'] },
    { name: 'Ethio-German Garage', address: 'Yeka Sub-City, Addis Ababa', city: 'Addis Ababa', phone: '+251116456789', email: 'ethiogerman@example.com', contactPerson: 'Meron Alemu', isAuthorized: true, specializations: ['German Vehicles', 'Engine Overhaul'] },
    { name: 'Dire Dawa Auto Repair', address: 'Kezira, Dire Dawa', city: 'Dire Dawa', phone: '+251252345678', email: 'ddauto@example.com', contactPerson: 'Ahmed Hassan', isAuthorized: true, specializations: ['General Repairs', 'Body Work'] },
  ]);

  console.log('\n✅ Seed complete! Login credentials:');
  console.log('  Admin:            admin@smartcar.com        / Admin@1234');
  console.log('  Agent:            agent@smartcar.com        / Agent@1234');
  console.log('  Underwriter:      underwriter@smartcar.com  / Under@1234');
  console.log('  Claims Officer:   claims@smartcar.com       / Claims@1234');
  console.log('  Assessor:         assessor@smartcar.com     / Assess@1234');
  console.log('  Finance Officer:  finance@smartcar.com      / Finance@1234');
  console.log('  Manager:          manager@smartcar.com      / Manage@1234');
  console.log('  Customer 1:       customer1@test.com        / Cust@1234');
  console.log('  Customer 2:       customer2@test.com        / Cust@1234');

  process.exit(0);
};

seed().catch(err => { console.error(err); process.exit(1); });

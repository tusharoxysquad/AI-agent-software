'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const Campaign = require('../src/models/Campaign');
const Contact = require('../src/models/Contact');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const campaigns = await Campaign.find({ deletedAt: null });
  if (!campaigns.length) {
    console.error('No campaigns found. Run seedCampaigns.js first.');
    process.exit(1);
  }

  const contactTemplates = {
    'Q3 Lead Generation': [
      { name: 'Rahul Sharma', phoneNumber: '+919876543210', email: 'rahul.sharma@example.com', company: 'Infosys', status: 'COMPLETED', outcome: 'INTERESTED' },
      { name: 'Priya Patel', phoneNumber: '+919876543211', email: 'priya.patel@example.com', company: 'TCS', status: 'COMPLETED', outcome: 'NOT_INTERESTED' },
      { name: 'Amit Kumar', phoneNumber: '+919876543212', email: 'amit.kumar@example.com', company: 'Wipro', status: 'COMPLETED', outcome: 'CALL_BACK' },
      { name: 'Sneha Reddy', phoneNumber: '+919876543213', email: 'sneha.reddy@example.com', company: 'HCL', status: 'COMPLETED', outcome: 'INTERESTED' },
      { name: 'Vikram Singh', phoneNumber: '+919876543214', email: 'vikram.singh@example.com', company: 'Tech Mahindra', status: 'FAILED', outcome: null },
    ],
    'Product Launch - CloudSuite Pro': [
      { name: 'Ananya Gupta', phoneNumber: '+919876543220', email: 'ananya.gupta@example.com', company: 'Flipkart', status: 'COMPLETED', outcome: 'INTERESTED' },
      { name: 'Rohan Mehta', phoneNumber: '+919876543221', email: 'rohan.mehta@example.com', company: 'Swiggy', status: 'PENDING', outcome: null },
      { name: 'Kavya Nair', phoneNumber: '+919876543222', email: 'kavya.nair@example.com', company: 'Zomato', status: 'COMPLETED', outcome: 'NOT_INTERESTED' },
      { name: 'Arjun Verma', phoneNumber: '+919876543223', email: 'arjun.verma@example.com', company: 'Paytm', status: 'PENDING', outcome: null },
      { name: 'Divya Joshi', phoneNumber: '+919876543224', email: 'divya.joshi@example.com', company: 'Ola', status: 'COMPLETED', outcome: 'INTERESTED' },
    ],
    'Customer Feedback Survey': [
      { name: 'Tushar Desai', phoneNumber: '+919876543230', email: 'tushar.desai@example.com', company: 'Razorpay', status: 'COMPLETED', outcome: 'INTERESTED' },
      { name: 'Meera Iyer', phoneNumber: '+919876543231', email: 'meera.iyer@example.com', company: 'CRED', status: 'PENDING', outcome: null },
      { name: 'Karan Malhotra', phoneNumber: '+919876543232', email: 'karan.malhotra@example.com', company: 'Zepto', status: 'COMPLETED', outcome: 'NOT_INTERESTED' },
      { name: 'Pooja Agarwal', phoneNumber: '+919876543233', email: 'pooja.agarwal@example.com', company: 'Meesho', status: 'PENDING', outcome: null },
      { name: 'Nikhil Bose', phoneNumber: '+919876543234', email: 'nikhil.bose@example.com', company: 'PhonePe', status: 'COMPLETED', outcome: 'INTERESTED' },
    ],
    'Re-engagement - Inactive Users': [
      { name: 'Sanya Kapoor', phoneNumber: '+919876543240', email: 'sanya.kapoor@example.com', company: 'Nykaa', status: 'PENDING', outcome: null },
      { name: 'Aditya Rao', phoneNumber: '+919876543241', email: 'aditya.rao@example.com', company: 'Myntra', status: 'PENDING', outcome: null },
      { name: 'Riya Choudhary', phoneNumber: '+919876543242', email: 'riya.choudhary@example.com', company: 'BigBasket', status: 'PENDING', outcome: null },
      { name: 'Harsh Pandey', phoneNumber: '+919876543243', email: 'harsh.pandey@example.com', company: 'Urban Company', status: 'PENDING', outcome: null },
      { name: 'Ishaan Tiwari', phoneNumber: '+919876543244', email: 'ishaan.tiwari@example.com', company: 'Dunzo', status: 'PENDING', outcome: null },
    ],
    'Enterprise Upsell Campaign': [
      { name: 'Nisha Saxena', phoneNumber: '+919876543250', email: 'nisha.saxena@example.com', company: 'Freshworks', status: 'PENDING', outcome: null },
      { name: 'Rajesh Pillai', phoneNumber: '+919876543251', email: 'rajesh.pillai@example.com', company: 'Zoho', status: 'PENDING', outcome: null },
      { name: 'Simran Gill', phoneNumber: '+919876543252', email: 'simran.gill@example.com', company: 'BrowserStack', status: 'PENDING', outcome: null },
      { name: 'Varun Khanna', phoneNumber: '+919876543253', email: 'varun.khanna@example.com', company: 'Postman', status: 'PENDING', outcome: null },
      { name: 'Tanya Mishra', phoneNumber: '+919876543254', email: 'tanya.mishra@example.com', company: 'Chargebee', status: 'PENDING', outcome: null },
    ],
  };

  let total = 0;
  for (const campaign of campaigns) {
    const contacts = contactTemplates[campaign.name];
    if (!contacts) continue;
    await Contact.deleteMany({ campaignId: campaign._id });
    const docs = contacts.map((c) => ({ ...c, campaignId: campaign._id, attemptCount: c.status === 'COMPLETED' ? 1 : 0 }));
    await Contact.insertMany(docs);
    await Campaign.findByIdAndUpdate(campaign._id, { totalContacts: docs.length });
    total += docs.length;
    console.log(`✅ ${campaign.name}: ${docs.length} contacts`);
  }

  console.log(`\n✅ Total: ${total} contacts seeded`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});

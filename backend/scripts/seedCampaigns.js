'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const Campaign = require('../src/models/Campaign');
const User = require('../src/models/User');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const user = await User.findOne({ isActive: true });
  if (!user) {
    console.error('No user found. Please register first.');
    process.exit(1);
  }

  await Campaign.deleteMany({ createdBy: user._id });

  const campaigns = [
    {
      name: 'Q3 Lead Generation',
      description: 'Outbound calls to warm leads from Q3 marketing list',
      status: 'COMPLETED',
      objective: 'Generate qualified leads for the sales team',
      agentName: 'Priya',
      agentPrompt: 'You are Priya, a friendly sales assistant calling on behalf of TechCorp.',
      openingMessage: 'Hi, am I speaking with you? This is Priya calling from TechCorp.',
      totalContacts: 250, completedContacts: 230, pendingContacts: 0,
      interestedContacts: 87, notInterestedContacts: 103, failedContacts: 20,
      concurrency: 3, maxRetries: 2, createdBy: user._id,
      startedAt: new Date('2026-07-01'), completedAt: new Date('2026-07-15'),
    },
    {
      name: 'Product Launch - CloudSuite Pro',
      description: 'Announce new CloudSuite Pro launch to existing customers',
      status: 'RUNNING',
      objective: 'Inform existing customers about CloudSuite Pro and schedule demos',
      agentName: 'Arjun',
      agentPrompt: 'You are Arjun, a product specialist at TechCorp calling to introduce CloudSuite Pro.',
      openingMessage: 'Hello, this is Arjun from TechCorp. I am calling about our exciting new product.',
      totalContacts: 500, completedContacts: 312, pendingContacts: 188,
      interestedContacts: 145, notInterestedContacts: 120, failedContacts: 47,
      concurrency: 5, maxRetries: 3, createdBy: user._id,
      startedAt: new Date('2026-08-10'),
    },
    {
      name: 'Customer Feedback Survey',
      description: 'Post-purchase satisfaction survey for July customers',
      status: 'PAUSED',
      objective: 'Collect NPS scores and feedback from recent customers',
      agentName: 'Meera',
      agentPrompt: 'You are Meera, a customer success agent conducting a quick satisfaction survey.',
      openingMessage: 'Hi, I am Meera from TechCorp. Do you have 2 minutes for a quick feedback call?',
      totalContacts: 180, completedContacts: 95, pendingContacts: 85,
      interestedContacts: 72, notInterestedContacts: 18, failedContacts: 5,
      concurrency: 2, maxRetries: 1, createdBy: user._id,
      startedAt: new Date('2026-08-05'), pausedAt: new Date('2026-08-12'),
    },
    {
      name: 'Re-engagement - Inactive Users',
      description: 'Win back users who have not logged in for 90+ days',
      status: 'READY',
      objective: 'Re-engage inactive users and offer special discount',
      agentName: 'Rahul',
      agentPrompt: 'You are Rahul from TechCorp reaching out to offer an exclusive comeback offer.',
      openingMessage: 'Hello, this is Rahul from TechCorp. We miss you and have a special offer!',
      totalContacts: 320, completedContacts: 0, pendingContacts: 320,
      interestedContacts: 0, notInterestedContacts: 0, failedContacts: 0,
      concurrency: 4, maxRetries: 2, createdBy: user._id,
    },
    {
      name: 'Enterprise Upsell Campaign',
      description: 'Upsell enterprise plan to high-usage SMB customers',
      status: 'DRAFT',
      objective: 'Convert top SMB customers to enterprise plan',
      agentName: 'Sneha',
      agentPrompt: 'You are Sneha, an enterprise account executive at TechCorp.',
      openingMessage: 'Hi, I am Sneha from TechCorp. I noticed your team has been growing rapidly.',
      totalContacts: 75, completedContacts: 0, pendingContacts: 75,
      interestedContacts: 0, notInterestedContacts: 0, failedContacts: 0,
      concurrency: 2, maxRetries: 3, createdBy: user._id,
    },
  ];

  await Campaign.insertMany(campaigns);
  console.log(`✅ Inserted ${campaigns.length} demo campaigns for user: ${user.email}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});

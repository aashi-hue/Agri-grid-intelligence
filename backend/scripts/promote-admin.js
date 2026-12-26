import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../src/models/user.js';

const email = String(process.argv[2] || '').toLowerCase().trim();
if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
  console.error('Usage: npm run admin:promote -- admin@example.com');
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is required in backend/.env or the environment.');
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_URI);
  const user = await User.findOne({ email });
  if (!user) {
    console.error('No account exists for that email. Register and verify the account first, then run this command.');
    process.exitCode = 1;
  } else if (!user.emailVerified) {
    console.error('Verify this email address before granting administrator access.');
    process.exitCode = 1;
  } else {
    user.role = 'Admin';
    user.isActive = true;
    await user.save();
    console.log(`Administrator role granted to ${user.email}. No password or secret was printed.`);
  }
} catch (error) {
  console.error('Administrator promotion failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ProviderProfile = require('../models/ProviderProfile');
const sendEmail = require('../utils/sendEmail');

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id.toString(), role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

exports.signup = async (req, res) => {
  try {
    const { name, email, password, phone, area, role = 'customer', inviteCode } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const normalizedRole = role.toLowerCase();
    if (!['customer', 'provider', 'admin'].includes(normalizedRole)) {
      return res.status(400).json({ message: 'Invalid role selected' });
    }

    if (normalizedRole === 'admin') {
      const expectedCode = process.env.ADMIN_INVITE_CODE || 'SAHULAT2026';
      if (!inviteCode || inviteCode.trim() !== expectedCode) {
        return res.status(403).json({
          message: 'Admin sign-up requires a valid Admin Invite Code',
        });
      }
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone || '',
      area: area || 'Gulshan-e-Iqbal, Karachi',
      role: normalizedRole,
      walletBalance: normalizedRole === 'customer' ? 15000 : 0,
    });

    const token = generateToken(user);

    res.status(201).json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        area: user.area,
        walletBalance: user.walletBalance,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Server error during signup' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const envAdminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
    const envAdminPassword = process.env.ADMIN_PASSWORD;

    if (envAdminEmail && normalizedEmail === envAdminEmail) {
      if (password === envAdminPassword) {
        let adminUser = await User.findOne({ email: envAdminEmail });
        if (!adminUser) {
          adminUser = await User.create({
            name: process.env.ADMIN_NAME || 'Maria Amin',
            email: envAdminEmail,
            password: envAdminPassword,
            role: 'admin',
            area: 'Head Office, Karachi',
            walletBalance: 0,
          });
        }
        const token = generateToken(adminUser);
        return res.json({
          token,
          user: {
            _id: adminUser._id,
            name: adminUser.name,
            email: adminUser.email,
            role: adminUser.role,
            phone: adminUser.phone,
            area: adminUser.area,
            walletBalance: adminUser.walletBalance,
          },
        });
      } else {
        await sendEmail({
          to: envAdminEmail,
          subject: 'Sahulat Security Alert: Failed Admin Login Attempt',
          text: `A failed login attempt was detected for Admin account (${normalizedEmail}) at ${new Date().toISOString()} from IP ${req.ip}.`,
          html: `<p><strong>Security Alert:</strong> A failed login attempt was detected for Admin account <code>${normalizedEmail}</code> at ${new Date().toISOString()}.</p>`,
        });
        return res.status(401).json({ message: 'Invalid credentials' });
      }
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      if (user.role === 'admin') {
        await sendEmail({
          to: process.env.ADMIN_EMAIL || user.email,
          subject: 'Sahulat Security Alert: Failed Admin Login Attempt',
          text: `A failed login attempt occurred for admin ${user.email} at ${new Date().toISOString()}.`,
        });
      }
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    let providerProfile = null;
    if (user.role === 'provider') {
      providerProfile = await ProviderProfile.findOne({ user: user._id });
    }

    const token = generateToken(user);

    res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        area: user.area,
        walletBalance: user.walletBalance,
        providerProfile,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Server error during login' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(401).json({ message: 'User session no longer exists' });
    }
    let providerProfile = null;
    if (user.role === 'provider') {
      providerProfile = await ProviderProfile.findOne({ user: user._id });
    }
    res.json({ user, providerProfile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.topUpWallet = async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!amount || amount <= 0 || amount > 50000) {
      return res.status(400).json({ message: 'Top-up amount must be between PKR 1 and PKR 50,000' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { walletBalance: amount } },
      { new: true }
    ).select('-password');

    res.json({
      message: `PKR ${amount} added to Sahulat Wallet`,
      walletBalance: updatedUser.walletBalance,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
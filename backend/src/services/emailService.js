import nodemailer from 'nodemailer';

const createTransporter = () => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
    return nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        }
    });
};

const sendMail = async (mailOptions) => {
    const transporter = createTransporter();
    if (!transporter) {
        console.log(`[DEV MODE] Email not sent (no SMTP credentials). To: ${mailOptions.to}, Subject: ${mailOptions.subject}`);
        return;
    }
    try {
        await transporter.sendMail({ from: process.env.EMAIL_USER, ...mailOptions });
        console.log(`Email sent to ${mailOptions.to}: ${mailOptions.subject}`);
    } catch (error) {
        console.error('Error sending email:', error.message);
    }
};

const sendOTP = async (email, otp) => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.log(`[DEV MODE] OTP for ${email}: ${otp}`);
        return;
    }
    await sendMail({
        to: email,
        subject: 'Your Auction App Verification Code',
        text: `Your verification code is: ${otp}. It expires in 10 minutes.`
    });
};

const clientUrl = () => process.env.CLIENT_URL || 'http://localhost:5173';

const sendOutbidEmail = async (userIdOrEmail, { itemTitle, amount, auctionId }) => {
    let email = userIdOrEmail;
    if (typeof userIdOrEmail !== 'string' || !userIdOrEmail.includes('@')) {
        const User = (await import('../models/User.js')).default;
        const user = await User.findById(userIdOrEmail).select('email');
        if (!user) return;
        email = user.email;
    }
    await sendMail({
        to: email,
        subject: `You've been outbid on "${itemTitle}"`,
        html: `
            <h2>You've been outbid!</h2>
            <p>Someone placed a bid of <strong>$${amount}</strong> on <strong>${itemTitle}</strong>.</p>
            <p><a href="${clientUrl()}/auctions/${auctionId}">Place a higher bid now</a></p>
        `
    });
};

const sendAuctionWonEmail = async (winnerEmail, { itemTitle, amount, auctionId }) => {
    await sendMail({
        to: winnerEmail,
        subject: `Congratulations! You won "${itemTitle}"`,
        html: `
            <h2>You won the auction! 🎉</h2>
            <p>Your winning bid of <strong>$${amount}</strong> for <strong>${itemTitle}</strong> was accepted.</p>
            <p><a href="${clientUrl()}/auctions/${auctionId}">Complete your payment</a></p>
        `
    });
};

const sendSellerSoldEmail = async (sellerEmail, { itemTitle, amount }) => {
    await sendMail({
        to: sellerEmail,
        subject: `Your item "${itemTitle}" sold!`,
        html: `
            <h2>Your item has sold!</h2>
            <p><strong>${itemTitle}</strong> sold for <strong>$${amount}</strong>.</p>
            <p>The buyer has been notified to complete payment. You'll be emailed when payment is received.</p>
        `
    });
};

const sendPaymentConfirmedEmail = async ({ winnerEmail, sellerEmail, itemTitle, amount }) => {
    await Promise.all([
        sendMail({
            to: sellerEmail,
            subject: `Payment received for "${itemTitle}"`,
            text: `The buyer's payment of $${amount} for "${itemTitle}" has been confirmed. You can now ship the item.`
        }),
        sendMail({
            to: winnerEmail,
            subject: `Payment confirmed for "${itemTitle}"`,
            text: `Your payment of $${amount} for "${itemTitle}" was successful. The seller has been notified to ship your item.`
        })
    ]);
};

export default { sendOTP, sendOutbidEmail, sendAuctionWonEmail, sendSellerSoldEmail, sendPaymentConfirmedEmail };

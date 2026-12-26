import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const userSchema = new mongoose.Schema(
    {
        googleId: { type: String, unique: true, sparse: true, trim: true },
        email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            trim: true,
            lowercase: true,
        },
        password: { type: String, select: false },
        firstName: { type: String, required: true, trim: true },
        lastName: { type: String, required: true, trim: true },
        avatar: { type: String, trim: true },
        isEmailVerified: { type: Boolean, default: false },
    },
    { timestamps: true },
);

userSchema.pre('validate', function () {
    if (!this.isNew && !this.isModified('googleId') && !this.isModified('password')) {
        return;
    }

    if (!this.googleId && !this.password) {
        this.invalidate('password', 'Either Google authentication or a password is required');
    }
});

userSchema.pre('save', async function () {
    if (!this.isModified('password') || !this.password) return;

    const hash = await bcrypt.hash(this.password, 10);
    this.password = hash;
});

userSchema.methods.comparePassword = async function (password) {
    if (!this.password || typeof password !== 'string') return false;
    return await bcrypt.compare(password, this.password);
};

const userModel = mongoose.model('users', userSchema);

export default userModel;

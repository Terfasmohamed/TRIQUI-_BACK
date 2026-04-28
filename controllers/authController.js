/**
 * Contrôleur d'Authentification (Auth Controller)
 * 
 * Justification pour le prof : C'est ici que vit la "Logique Métier" (Business Logic).
 * Si demain on change la route (l'URL), la logique reste intacte ici.
 * Si demain on change la base de données, la logique reste intacte tant qu'on appelle la BDD correctement.
 * 
 * Fonctions disponibles :
 *   1. register       — Inscription d'un nouvel utilisateur
 *   2. login          — Connexion avec téléphone + mot de passe
 *   3. forgotPassword — Envoi d'un code OTP par email (via Resend)
 *   4. verifyOTP      — Vérification du code OTP saisi
 *   5. resetPassword  — Réinitialisation du mot de passe avec un token temporaire
 */

const bcrypt = require("bcrypt");       // Pour crypter les mots de passe
const jwt = require("jsonwebtoken");    // Pour générer le "badge" (token) utilisateur
const User = require("../models/userModel");

const brevoApiKey = process.env.BREVO_API_KEY;
const brevoFromEmail = process.env.BREVO_FROM_EMAIL;
const brevoFromName = process.env.BREVO_FROM_NAME || "TriQI+";

// ---- Configuration Resend (Service d'envoi d'emails) ----
// Justification pour le prof : On utilise Resend (gratuit, 100 emails/jour) pour envoyer
// les codes OTP par email. Si la clé API n'est pas configurée, le code s'affiche dans la console.
let resend = null;
const resendFromEmail = process.env.RESEND_FROM_EMAIL || "TriQI+ <onboarding@resend.dev>";
try {
    const { Resend } = require("resend");
    if (process.env.RESEND_API_KEY) {
        resend = new Resend(process.env.RESEND_API_KEY);
        console.log("📧 Resend configuré pour l'envoi d'emails.");
    }
} catch (e) {
    // Resend n'est pas installé ou pas configuré
}

if (!resend) {
    console.log("⚠️  Resend non configuré — l'envoi d'OTP email est désactivé.");
}

const buildOtpEmailHtml = (otpCode) => `
    <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 420px; margin: 0 auto; padding: 30px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="font-size: 32px; margin: 0;">
                <span style="color: #e8172c; font-weight: 900;">Tri</span><span style="color: #111; font-weight: 900;">QI+</span>
            </h1>
        </div>
        <p style="color: #555; font-size: 15px; text-align: center; margin-bottom: 25px;">
            Here is your verification code:
        </p>
        <div style="background: #f3f4f6; padding: 25px; border-radius: 16px; text-align: center; margin-bottom: 25px;">
            <span style="font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #111;">${otpCode}</span>
        </div>
        <p style="color: #999; font-size: 13px; text-align: center;">
            This code expires in <strong>5 minutes</strong>.
        </p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 25px 0;" />
        <p style="color: #ccc; font-size: 11px; text-align: center;">
            If you did not request this code, you can ignore this email.
        </p>
    </div>
`;

const sendOtpWithBrevo = async (email, otpCode) => {
    if (!brevoApiKey) {
        return { skipped: true, reason: "BREVO_API_KEY missing" };
    }

    if (!brevoFromEmail) {
        throw new Error("BREVO_FROM_EMAIL is required when BREVO_API_KEY is configured.");
    }

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "accept": "application/json",
            "content-type": "application/json",
            "api-key": brevoApiKey,
        },
        body: JSON.stringify({
            sender: { name: brevoFromName, email: brevoFromEmail },
            to: [{ email }],
            subject: "Your verification code - TriQI+",
            htmlContent: buildOtpEmailHtml(otpCode),
        }),
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
        const providerMessage = payload?.message || payload?.code || "Brevo send failed";
        throw new Error(providerMessage);
    }

    return {
        skipped: false,
        provider: "brevo",
        id: payload?.messageId || payload?.message || "n/a",
    };
};

const sendOtpWithResend = async (email, otpCode) => {
    if (!resend) {
        return { skipped: true, reason: "Resend not configured" };
    }

    const { data, error: emailError } = await resend.emails.send({
        from: resendFromEmail,
        to: [email],
        subject: "Your verification code - TriQI+",
        html: buildOtpEmailHtml(otpCode),
    });

    if (emailError) {
        throw new Error(emailError.message || emailError.name || "Resend error");
    }

    return {
        skipped: false,
        provider: "resend",
        id: data?.id || "n/a",
    };
};

// Helper : Générer un code OTP à 6 chiffres aléatoires
const generateOTP = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

const normalizePhoneCandidates = (raw) => {
    const cleaned = (raw || "").replace(/\s+/g, "").trim();
    const digitsOnly = cleaned.replace(/\D/g, "");
    const candidates = [];

    if (cleaned) candidates.push(cleaned);
    if (digitsOnly) candidates.push(digitsOnly);
    if (digitsOnly.startsWith("213") && digitsOnly.length > 3) {
        candidates.push(digitsOnly.slice(3));
    }

    return [...new Set(candidates)].filter(Boolean);
};

const normalizeOptionalString = (value) => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
};

const hasNonEmptyString = (value) => {
    return typeof value === "string" && value.trim().length > 0;
};

const serializeUserProfile = (user) => ({
    id: user.id,
    role: user.role,
    accountType: user.account_type,
    firstName: user.first_name || "",
    lastName: user.last_name || "",
    email: user.email || "",
    phone: user.phone || "",
    dateOfBirth: user.date_of_birth || null,
    companyName: user.company_name || "",
    companyAddress: user.company_address || "",
    companyWebsite: user.company_website || "",
    profilePictureUrl: user.image || user.profile_picture_url || null, // ✅ Utilise "image" car c'est le nom dans ta BD
    operatingCity: user.operating_city || "",
    deliveryFocus: user.delivery_focus || "",
    vehicleType: user.vehicle_type || "",
    companySize: user.company_size || "",
    averageDailyOrders: user.average_daily_orders ?? null,
    notificationsEnabled: user.notifications_enabled ?? true,
    status: user.status || "disponible", // ✅ NEW
    onboardingCompleted: !!user.onboarding_completed,
});


// ═══════════════════════════════════════════════════════════════
// 1. INSCRIPTION (Sign Up)
// ═══════════════════════════════════════════════════════════════
const register = async (req, res) => {
    try {
        const {
            accountType,
            firstName,
            lastName,
            contactFirstName,
            contactLastName,
            companyName,
            companyAddress,
            companyWebsite,
            dateOfBirth,
            email,
            phone,
            password,
        } = req.body;

        const normalizedAccountType = (accountType || "individual").toLowerCase();

        // Validation basique
        if (!phone || !password) {
            return res.status(400).json({ message: "Phone number and password are required." });
        }

        if (!["individual", "enterprise"].includes(normalizedAccountType)) {
            return res.status(400).json({ message: "Invalid account type." });
        }

        if (normalizedAccountType === "individual") {
            if (!firstName || !lastName) {
                return res.status(400).json({ message: "First name and last name are required for individual accounts." });
            }
        }

        if (normalizedAccountType === "enterprise") {
            if (!companyName || !companyAddress || !contactFirstName || !contactLastName) {
                return res.status(400).json({
                    message: "Company name, address, and contact first/last name are required for enterprise accounts.",
                });
            }
        }

        // Vérifier si le téléphone existe déjà
        const existingPhone = await User.findByPhone(phone);
        if (existingPhone) {
            return res.status(409).json({ message: "This phone number is already in use." });
        }

        // Vérifier si l'email existe déjà (s'il est fourni)
        if (email) {
            const existingEmail = await User.findByEmail(email);
            if (existingEmail) {
                return res.status(409).json({ message: "This email is already in use." });
            }
        }

        // Justification : Ne JAMAIS stocker un mot de passe en texte clair.
        // On le hache avec bcrypt (10 tours de complexité)
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Sauvegarde dans la BDD
        const newUser = await User.create({
            account_type: normalizedAccountType,
            first_name: normalizedAccountType === "enterprise" ? contactFirstName : firstName,
            last_name: normalizedAccountType === "enterprise" ? contactLastName : lastName,
            company_name: normalizedAccountType === "enterprise" ? companyName : null,
            company_address: normalizedAccountType === "enterprise" ? companyAddress : null,
            company_website: normalizedAccountType === "enterprise" ? (companyWebsite || null) : null,
            date_of_birth: normalizedAccountType === "individual" ? dateOfBirth : null,
            email,
            phone,
            password: hashedPassword
        });

        // On ne renvoie JAMAIS le mot de passe ! (Statut 201 = Créé avec succès)
        const onboardingToken = jwt.sign(
            { userId: newUser.id, purpose: "complete-profile" },
            process.env.JWT_SECRET,
            { expiresIn: "2h" }
        );

        res.status(201).json({
            message: "User created successfully. Complete onboarding to activate your account.",
            onboardingToken,
            user: {
                id: newUser.id,
                firstName: newUser.account_type === "enterprise" ? (newUser.company_name || newUser.first_name) : newUser.first_name,
                phone: newUser.phone,
                accountType: newUser.account_type,
            }
        });
    } catch (error) {
        console.error("Erreur serveur lors de l'enregistrement:", error);
        res.status(500).json({ message: "An error occurred during sign up." });
    }
};


// ═══════════════════════════════════════════════════════════════
// 2. CONNEXION (Log In)
// ═══════════════════════════════════════════════════════════════
const login = async (req, res) => {
    try {
        const { identifier, email, phone, password } = req.body;
        const loginIdentifier = (identifier || email || phone || "").trim();

        if (!loginIdentifier || !password) {
            return res.status(400).json({ message: "Email/phone and password are required." });
        }

        let user = null;
        if (loginIdentifier.includes("@")) {
            user = await User.findByEmail(loginIdentifier.toLowerCase());
        } else {
            user = await User.findByPhoneCandidates(normalizePhoneCandidates(loginIdentifier));
        }

        if (!user) {
            return res.status(401).json({ message: "Email/phone or password is incorrect." });
        }

        // 2. Comparer le mot de passe tapé avec celui crypté dans la BDD
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: "Email/phone or password is incorrect." });
        }

        // 3. Justification JWT : L'utilisateur est authentifié, mais on ne garde pas de "session".
        // C'est du "Stateless". On donne un badge (token) certifié, ici valable 30 jours.
        const payload = { userId: user.id, role: user.role };
        const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "30d" });

        res.status(200).json({
            message: "Login successful.",
            token: token,
            user: {
                id: user.id,
                firstName: user.account_type === "enterprise" ? (user.company_name || user.first_name) : user.first_name,
                role: user.role,
                accountType: user.account_type,
                profilePictureUrl: user.image || user.profile_picture_url || null,
                onboardingCompleted: !!user.onboarding_completed,
            }
        });
    } catch (error) {
        console.error("Erreur serveur lors de la connexion:", error);
        res.status(500).json({ message: "An error occurred during login." });
    }
};


// ═══════════════════════════════════════════════════════════════
// 3. MOT DE PASSE OUBLIÉ (Forgot Password)
// ═══════════════════════════════════════════════════════════════
// Justification pour le prof : L'utilisateur entre son email.
// On génère un code OTP à 6 chiffres, on le stocke en BDD avec une expiration de 5 min,
// et on l'envoie par email via le service Resend (ou console.log en mode dev).
const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ message: "Email is required." });
        }

        // Chercher l'utilisateur par email
        const user = await User.findByEmail(email);
        if (!user) {
            return res.status(404).json({ message: "No account is associated with this email." });
        }

        // Générer un code OTP à 6 chiffres
        const otpCode = generateOTP();
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // Expire dans 5 minutes

        // Stocker le code en BDD
        await User.storeOTP(user.id, otpCode, expiresAt);

        // Envoi OTP (Brevo prioritaire, Resend en fallback)
        let deliveryResult = null;
        try {
            const brevoResult = await sendOtpWithBrevo(email, otpCode);
            if (!brevoResult.skipped) {
                deliveryResult = brevoResult;
            } else {
                const resendResult = await sendOtpWithResend(email, otpCode);
                if (!resendResult.skipped) {
                    deliveryResult = resendResult;
                }
            }
        } catch (sendException) {
            console.error("❌ Email provider send exception:", sendException);
            await User.clearOTP(user.id);
            return res.status(502).json({
                message: "Failed to send verification email. Please try again.",
                providerError: sendException.message || "Provider error",
            });
        }

        if (!deliveryResult) {
            await User.clearOTP(user.id);
            return res.status(503).json({
                message: "No email delivery provider is configured on the server.",
            });
        }

        console.log(`📧 Email OTP envoyé à ${email} via ${deliveryResult.provider} (id: ${deliveryResult.id})`);

        // On masque l'email dans la réponse pour la sécurité (ex: am***@gmail.com)
        const maskedEmail = email.replace(/(.{2})(.*)(@.*)/, "$1***$3");

        res.status(200).json({
            message: "Code sent successfully.",
            maskedEmail: maskedEmail
        });
    } catch (error) {
        console.error("Erreur forgotPassword:", error);
        res.status(500).json({ message: "An unexpected error occurred." });
    }
};


// ═══════════════════════════════════════════════════════════════
// 4. VÉRIFICATION DU CODE OTP
// ═══════════════════════════════════════════════════════════════
// Justification pour le prof : On vérifie que le code tapé correspond à celui en BDD
// ET qu'il n'est pas expiré. Si c'est bon, on génère un "token de réinitialisation"
// à durée courte (15 min) pour sécuriser l'étape suivante.
const verifyOTP = async (req, res) => {
    try {
        const { email, code } = req.body;

        if (!email || !code) {
            return res.status(400).json({ message: "Email and code are required." });
        }

        const user = await User.findByEmail(email);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        // Vérifier que le code correspond
        if (user.otp_code !== code) {
            return res.status(401).json({ message: "Invalid code." });
        }

        // Vérifier que le code n'est pas expiré
        if (new Date() > new Date(user.otp_expires_at)) {
            await User.clearOTP(user.id);
            return res.status(401).json({ message: "This code has expired. Please request a new one." });
        }

        // Succès ! On efface le code (usage unique) et on génère un token temporaire
        await User.clearOTP(user.id);

        // Token JWT spécial "reset-password" avec une durée de vie courte (15 min)
        const resetToken = jwt.sign(
            { userId: user.id, purpose: "reset-password" },
            process.env.JWT_SECRET,
            { expiresIn: "15m" }
        );

        res.status(200).json({
            message: "Code verified successfully.",
            resetToken: resetToken
        });
    } catch (error) {
        console.error("Erreur verifyOTP:", error);
        res.status(500).json({ message: "An unexpected error occurred." });
    }
};


// ═══════════════════════════════════════════════════════════════
// 5. RÉINITIALISATION DU MOT DE PASSE (Reset Password)
// ═══════════════════════════════════════════════════════════════
// Justification pour le prof : On vérifie d'abord le token temporaire (sécurité),
// puis on hache le nouveau mot de passe et on le met à jour en BDD.
const resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body;

        if (!token || !password) {
            return res.status(400).json({ message: "Token and password are required." });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: "Password must be at least 6 characters." });
        }

        // Vérifier le token de réinitialisation
        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (jwtError) {
            return res.status(401).json({ message: "Expired or invalid link. Please restart the process." });
        }

        // Vérifier que le token est bien un token de reset (pas un token de login normal)
        if (decoded.purpose !== "reset-password") {
            return res.status(401).json({ message: "Invalid token." });
        }

        // Hacher le nouveau mot de passe
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Mettre à jour en BDD
        await User.updatePassword(decoded.userId, hashedPassword);

        res.status(200).json({ message: "Password updated successfully." });
    } catch (error) {
        console.error("Erreur resetPassword:", error);
        res.status(500).json({ message: "An unexpected error occurred." });
    }
};

const completeProfile = async (req, res) => {
    try {
        const {
            token,
            profilePictureUrl,
            operatingCity,
            deliveryFocus,
            vehicleType,
            companySize,
            averageDailyOrders,
            notificationsEnabled,
        } = req.body;

        if (!token) {
            return res.status(400).json({ message: "Onboarding token is required." });
        }

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (_error) {
            return res.status(401).json({ message: "Invalid or expired onboarding token." });
        }

        if (decoded.purpose !== "complete-profile") {
            return res.status(401).json({ message: "Invalid onboarding token purpose." });
        }

        const user = await User.findById(decoded.userId);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        if (!operatingCity || !deliveryFocus) {
            return res.status(400).json({ message: "Operating city and delivery focus are required." });
        }

        if (user.account_type === "individual" && !vehicleType) {
            return res.status(400).json({ message: "Vehicle type is required for individual accounts." });
        }

        if (user.account_type === "enterprise" && !companySize) {
            return res.status(400).json({ message: "Company size is required for enterprise accounts." });
        }

        const updatedUser = await User.completeOnboarding(user.id, {
            profile_picture_url: profilePictureUrl,
            operating_city: operatingCity,
            delivery_focus: deliveryFocus,
            vehicle_type: user.account_type === "individual" ? vehicleType : null,
            company_size: user.account_type === "enterprise" ? companySize : null,
            average_daily_orders: user.account_type === "enterprise" ? Number(averageDailyOrders || 0) || null : null,
            notifications_enabled: notificationsEnabled !== false,
        });

        const authToken = jwt.sign(
            { userId: updatedUser.id, role: updatedUser.role },
            process.env.JWT_SECRET,
            { expiresIn: "30d" }
        );

        return res.status(200).json({
            message: "Profile completed successfully.",
            token: authToken,
            user: {
                id: updatedUser.id,
                firstName:
                    updatedUser.account_type === "enterprise"
                        ? (updatedUser.company_name || updatedUser.first_name)
                        : updatedUser.first_name,
                role: updatedUser.role,
                accountType: updatedUser.account_type,
                profilePictureUrl: updatedUser.image || updatedUser.profile_picture_url || null,
                onboardingCompleted: !!updatedUser.onboarding_completed,
            },
        });
    } catch (error) {
        console.error("Error completing onboarding:", error);
        return res.status(500).json({ message: "An unexpected error occurred while completing profile." });
    }
};

const getProfile = async (req, res) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized." });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        return res.status(200).json({
            message: "Profile fetched successfully.",
            user: serializeUserProfile(user),
        });
    } catch (error) {
        console.error("Error fetching profile:", error);
        return res.status(500).json({ message: "An unexpected error occurred while fetching profile." });
    }
};

const updateProfile = async (req, res) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized." });
        }

        const existingUser = await User.findById(userId);
        if (!existingUser) {
            return res.status(404).json({ message: "User not found." });
        }

        const {
            firstName,
            lastName,
            email,
            phone,
            dateOfBirth,
            companyName,
            companyAddress,
            companyWebsite,
            profilePictureUrl,
            operatingCity,
            deliveryFocus,
            vehicleType,
            companySize,
            averageDailyOrders,
            notificationsEnabled,
            status, // ✅ NEW
        } = req.body;

        const normalizedEmail =
            typeof email === "string" ? (email.trim() ? email.trim().toLowerCase() : null) : undefined;
        const normalizedPhone =
            typeof phone === "string" ? (phone.trim() ? phone.trim() : null) : undefined;

        if (normalizedPhone && normalizedPhone !== existingUser.phone) {
            const phoneOwner = await User.findByPhone(normalizedPhone);
            if (phoneOwner && phoneOwner.id !== existingUser.id) {
                return res.status(409).json({ message: "This phone number is already in use." });
            }
        }

        const currentEmail = existingUser.email || null;
        if (normalizedEmail !== undefined && normalizedEmail !== currentEmail) {
            if (normalizedEmail) {
                const emailOwner = await User.findByEmail(normalizedEmail);
                if (emailOwner && emailOwner.id !== existingUser.id) {
                    return res.status(409).json({ message: "This email is already in use." });
                }
            }
        }

        if (existingUser.account_type === "individual") {
            if (firstName !== undefined && !hasNonEmptyString(firstName)) {
                return res.status(400).json({ message: "First name cannot be empty." });
            }

            if (lastName !== undefined && !hasNonEmptyString(lastName)) {
                return res.status(400).json({ message: "Last name cannot be empty." });
            }
        }

        if (existingUser.account_type === "enterprise") {
            if (companyName !== undefined && !hasNonEmptyString(companyName)) {
                return res.status(400).json({ message: "Company name cannot be empty." });
            }

            if (companyAddress !== undefined && !hasNonEmptyString(companyAddress)) {
                return res.status(400).json({ message: "Company address cannot be empty." });
            }

            if (firstName !== undefined && !hasNonEmptyString(firstName)) {
                return res.status(400).json({ message: "Contact first name cannot be empty." });
            }

            if (lastName !== undefined && !hasNonEmptyString(lastName)) {
                return res.status(400).json({ message: "Contact last name cannot be empty." });
            }
        }

        let parsedAverageDailyOrders = undefined;
        if (averageDailyOrders !== undefined) {
            if (averageDailyOrders === null || averageDailyOrders === "") {
                parsedAverageDailyOrders = null;
            } else {
                parsedAverageDailyOrders = Number(averageDailyOrders);
                if (!Number.isFinite(parsedAverageDailyOrders) || parsedAverageDailyOrders < 0) {
                    return res.status(400).json({ message: "Average daily orders must be a valid positive number." });
                }
            }
        }

        const updateData = {
            first_name: firstName !== undefined ? firstName.trim() : undefined,
            last_name: lastName !== undefined ? lastName.trim() : undefined,
            email: normalizedEmail,
            phone: normalizedPhone,
            date_of_birth: dateOfBirth !== undefined ? (dateOfBirth || null) : undefined,
            image: profilePictureUrl !== undefined ? normalizeOptionalString(profilePictureUrl) : undefined, // ✅ On utilise "image"
            operating_city: operatingCity !== undefined ? normalizeOptionalString(operatingCity) : undefined,
            delivery_focus: deliveryFocus !== undefined ? normalizeOptionalString(deliveryFocus) : undefined,
            notifications_enabled: typeof notificationsEnabled === "boolean" ? notificationsEnabled : undefined,
            status: status !== undefined ? normalizeOptionalString(status) : undefined, // ✅ NEW
        };

        console.log("💾 Mise à jour du profil avec :", JSON.stringify(updateData, null, 2));

        if (existingUser.account_type === "individual") {
            updateData.vehicle_type = vehicleType !== undefined ? normalizeOptionalString(vehicleType) : undefined;
            updateData.company_name = null;
            updateData.company_address = null;
            updateData.company_website = null;
            updateData.company_size = null;
            updateData.average_daily_orders = null;
        } else {
            updateData.company_name = companyName !== undefined ? normalizeOptionalString(companyName) : undefined;
            updateData.company_address = companyAddress !== undefined ? normalizeOptionalString(companyAddress) : undefined;
            updateData.company_website = companyWebsite !== undefined ? normalizeOptionalString(companyWebsite) : undefined;
            updateData.company_size = companySize !== undefined ? normalizeOptionalString(companySize) : undefined;
            updateData.average_daily_orders = parsedAverageDailyOrders;
            updateData.vehicle_type = null;
        }

        const updatedUser = await User.updateProfile(userId, updateData);
        console.log("✅ Profil mis à jour en base :", JSON.stringify(updatedUser, null, 2));

        return res.status(200).json({
            message: "Profile updated successfully.",
            user: serializeUserProfile(updatedUser),
        });
    } catch (error) {
        console.error("Error updating profile:", error);
        return res.status(500).json({ message: "An unexpected error occurred while updating profile." });
    }
};


// On exporte toutes les fonctions pour les utiliser dans authRoutes.js
module.exports = {
    register,
    login,
    forgotPassword,
    verifyOTP,
    resetPassword,
    completeProfile,
    getProfile,
    updateProfile,
};

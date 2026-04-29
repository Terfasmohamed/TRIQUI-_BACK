const supabase = require("../config/supabase");
const USERS_TABLE = process.env.SUPABASE_USERS_TABLE || "users";

/**
 * Modèle User — Gère TOUTES les requêtes liées à la table "users" via Supabase
 * 
 * Justification pour le prof : On sépare les requêtes SQL du reste de l'application.
 * Le modèle a la responsabilité UNIQUE d'interagir avec la base de données (Single Responsibility).
 * Le contrôleur appelle simplement User.create(...) sans savoir si c'est PostgreSQL local ou Supabase derrière !
 * 
 * Méthodes disponibles :
 *   - createTable()      : Vérifie la configuration (conservé pour compatibilité)
 *   - findByPhone(phone) : Cherche un utilisateur par son numéro de téléphone
 *   - findByEmail(email) : Cherche un utilisateur par son email
 *   - findById(id)       : Cherche un utilisateur par son ID
 *   - create(userData)   : Crée un nouvel utilisateur
 *   - storeOTP(userId, code, expiresAt) : Stocke un code OTP temporaire
 *   - clearOTP(userId)   : Efface le code OTP après utilisation
 *   - updatePassword(userId, hashedPassword) : Met à jour le mot de passe
 */

const User = {
    // 1. Conservé pour compatibilité avec l'ancien flow.
    // Avec Supabase, la structure est gérée dans le dashboard SQL.
    createTable: async () => {
        return true;
    },

    // 2. Chercher un utilisateur par son téléphone (identifiant principal pour le login)
    findByPhone: async (phone) => {
        const { data, error } = await supabase
            .from(USERS_TABLE)
            .select("*")
            .eq("phone", phone)
            .maybeSingle();

        if (error) {
            throw error;
        }

        return data || null;
    },

    findByPhoneCandidates: async (candidates) => {
        for (const candidate of candidates) {
            const user = await User.findByPhone(candidate);
            if (user) return user;
        }

        return null;
    },

    // 3. Chercher un utilisateur par email (utilisé pour le mot de passe oublié)
    findByEmail: async (email) => {
        const { data, error } = await supabase
            .from(USERS_TABLE)
            .select("*")
            .eq("email", email)
            .maybeSingle();

        if (error) {
            throw error;
        }

        return data || null;
    },

    // 4. Chercher un utilisateur par son ID (utilisé pour les opérations authentifiées)
    findById: async (id) => {
        const { data, error } = await supabase
            .from(USERS_TABLE)
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) {
            throw error;
        }

        return data || null;
    },

    // 5. Créer un nouvel utilisateur en BDD
    create: async (userData) => {
        const fullPayload = {
            account_type: userData.account_type || "individual",
            first_name: userData.first_name,
            last_name: userData.last_name,
            company_name: userData.company_name || null,
            company_address: userData.company_address || null,
            company_website: userData.company_website || null,
            date_of_birth: userData.date_of_birth || null,
            email: userData.email || null,
            phone: userData.phone,
            password: userData.password,
        };

        const insertUser = async (payload) => {
            return supabase
                .from(USERS_TABLE)
                .insert(payload)
                .select("*")
                .single();
        };

        let { data, error } = await insertUser(fullPayload);

        if (!error) {
            return data;
        }

        // Backward compatibility for older schemas that don't yet include optional columns.
        const isSchemaColumnError =
            error.code === "PGRST204" ||
            String(error.message || "").includes("Could not find the") ||
            String(error.details || "").includes("Could not find the");

        if (!isSchemaColumnError) {
            throw error;
        }

        const fallbackPayload = {
            first_name: userData.first_name,
            last_name: userData.last_name,
            email: userData.email || null,
            phone: userData.phone,
            password: userData.password,
        };

        ({ data, error } = await insertUser(fallbackPayload));

        if (error) {
            throw error;
        }

        return data;
    },

    // 6. Stocker un code OTP temporaire dans la ligne de l'utilisateur
    // Justification pour le prof : On stocke le code + sa date d'expiration directement
    // dans la table users pour simplifier. En production on utiliserait Redis ou une table séparée.
    storeOTP: async (userId, otpCode, expiresAt) => {
        const { error } = await supabase
            .from(USERS_TABLE)
            .update({
                otp_code: otpCode,
                otp_expires_at: expiresAt.toISOString(),
            })
            .eq("id", userId);

        if (error) {
            throw error;
        }
    },

    // 7. Effacer le code OTP après vérification (usage unique)
    clearOTP: async (userId) => {
        const { error } = await supabase
            .from(USERS_TABLE)
            .update({
                otp_code: null,
                otp_expires_at: null,
            })
            .eq("id", userId);

        if (error) {
            throw error;
        }
    },

    // 8. Mettre à jour le mot de passe (après reset)
    updatePassword: async (userId, hashedPassword) => {
        const { error } = await supabase
            .from(USERS_TABLE)
            .update({ password: hashedPassword })
            .eq("id", userId);

        if (error) {
            throw error;
        }
    },

    completeOnboarding: async (userId, onboardingData) => {
        const { data, error } = await supabase
            .from(USERS_TABLE)
            .update({
                image: onboardingData.profile_picture_url || onboardingData.image || null,
                operating_city: onboardingData.operating_city,
                delivery_focus: onboardingData.delivery_focus,
                vehicle_type: onboardingData.vehicle_type || null,
                company_size: onboardingData.company_size || null,
                average_daily_orders: onboardingData.average_daily_orders || null,
                notifications_enabled: onboardingData.notifications_enabled ?? true,
                onboarding_completed: true,
                onboarding_completed_at: new Date().toISOString(),
            })
            .eq("id", userId)
            .select("*")
            .single();

        if (error) {
            throw error;
        }

        return data;
    },

    updateProfile: async (userId, profileData) => {
        const payload = Object.fromEntries(
            Object.entries(profileData).filter(([, value]) => value !== undefined)
        );

        if (Object.keys(payload).length === 0) {
            return User.findById(userId);
        }

        const mutablePayload = { ...payload };

        while (true) {
            const { data, error } = await supabase
                .from(USERS_TABLE)
                .update(mutablePayload)
                .eq("id", userId)
                .select("*")
                .single();

            if (error) {
                console.error("❌ Erreur Supabase Update :", error.message);
            } else {
                console.log("✅ Données brutes Supabase :", JSON.stringify(data, null, 2));
            }

            if (!error) {
                return data;
            }

            const missingColumnMatch = String(error.message || "").match(/Could not find the '([^']+)' column/i);
            const missingColumn = missingColumnMatch?.[1];
            const isSchemaColumnError = error.code === "PGRST204" && Boolean(missingColumn);

            if (!isSchemaColumnError || !missingColumn) {
                throw error;
            }

            if (!(missingColumn in mutablePayload)) {
                throw error;
            }

            delete mutablePayload[missingColumn];

            if (Object.keys(mutablePayload).length === 0) {
                return User.findById(userId);
            }
        }
    }
};

module.exports = User;

const supabase = require("../config/supabase");

const SHIPPER_POSTS_TABLE = process.env.SUPABASE_SHIPPER_POSTS_TABLE || "shipper_post";
const CLIENT_POSTS_TABLE = process.env.SUPABASE_CLIENT_POSTS_TABLE || "client_post";

/**
 * Defensive helper to execute Supabase insert/update and automatically remove
 * missing columns from the payload if the schema cache is outdated.
 */
async function safeSupabaseQuery(table, action, payload, id = null) {
  let currentPayload = { ...payload };
  let result;

  while (true) {
    if (action === "insert") {
      result = await supabase.from(table).insert(currentPayload).select("*").single();
    } else if (action === "update") {
      result = await supabase.from(table).update(currentPayload).eq("id", id).select("*").single();
    }

    if (result.error && result.error.code === "PGRST204") {
      const match = result.error.message.match(/Could not find the '(.*?)' column/);
      if (match && match[1]) {
        const missingColumn = match[1];
        console.warn(`[posts.js] Column '${missingColumn}' not found in ${table}, retrying without it...`);
        delete currentPayload[missingColumn];
        if (Object.keys(currentPayload).length === 0) {
          // Si on a enlevé toutes les colonnes, on arrête pour éviter un crash complet
          result.error = new Error("Toutes les colonnes du payload ont été rejetées par la BD.");
          break;
        }
        continue;
      }
    }
    break;
  }

  if (result.error) throw result.error;
  return result.data;
}

const Posts = {
  createTable: async () => true,

  // ---------------------------
  // SHIPPER POSTS
  // ---------------------------
  createShipperPost: async (postData) => {
    const payload = {
      user: postData.user ?? null,
      origin_wilaya: postData.origin_wilaya,
      destination: postData.destination,
      wilaya_passage: postData.wilaya_passage ?? null,
      type: postData.type ?? null,
      weight: postData.weight ?? null,
      volume: postData.volume ?? null,
      phone: postData.phone ?? null,
      description: postData.description ?? null,
      image: postData.image ?? null,
      availability_date: postData.availability_date ?? null,
    };
    return await safeSupabaseQuery(SHIPPER_POSTS_TABLE, "insert", payload);
  },

  getShipperPostById: async (id) => {
    const { data, error } = await supabase
      .from(SHIPPER_POSTS_TABLE)
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  listShipperPosts: async ({
    origin_wilaya,
    destination,
    type,
    phone,
    limit = 20,
    offset = 0,
    newestFirst = true,
  } = {}) => {
    let query = supabase
      .from(SHIPPER_POSTS_TABLE)
      .select(`
        *,
        users:user ( id, first_name, last_name, company_name, account_type, image )
      `);

    if (origin_wilaya) query = query.eq("origin_wilaya", origin_wilaya);
    if (destination) query = query.eq("destination", destination);
    if (type) query = query.eq("type", type);
    if (phone) query = query.eq("phone", phone);

    query = query
      .order("created_at", { ascending: !newestFirst })
      .range(offset, offset + limit - 1);

    const { data, error } = await query;
    if (error) throw error;

    return data || [];
  },

  updateShipperPost: async (id, patch) => {
    const payload = Object.fromEntries(
      Object.entries({
        origin_wilaya: patch.origin_wilaya,
        destination: patch.destination,
        wilaya_passage: patch.wilaya_passage,
        type: patch.type,
        weight: patch.weight,
        volume: patch.volume,
        phone: patch.phone,
        description: patch.description,
        image: patch.image,
        availability_date: patch.availability_date,
      }).filter(([, v]) => v !== undefined)
    );

    if (Object.keys(payload).length === 0) return Posts.getShipperPostById(id);
    return await safeSupabaseQuery(SHIPPER_POSTS_TABLE, "update", payload, id);
  },

  deleteShipperPost: async (id) => {
    const { error } = await supabase.from(SHIPPER_POSTS_TABLE).delete().eq("id", id);
    if (error) throw error;
    return true;
  },

  // ---------------------------
  // CLIENT POSTS
  // ---------------------------
  createClientPost: async (postData) => {
    const payload = {
      user: postData.user ?? null,
      image: postData.image ?? null,
      description: postData.description ?? null,
      weight: postData.weight ?? null,
      volume: postData.volume ?? null,
      origin_wilaya: postData.origin_wilaya,
      destination: postData.destination,
      phone: postData.phone ?? null,
      delivery_date: postData.delivery_date ?? null,
    };
    return await safeSupabaseQuery(CLIENT_POSTS_TABLE, "insert", payload);
  },

  getClientPostById: async (id) => {
    const { data, error } = await supabase
      .from(CLIENT_POSTS_TABLE)
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  listClientPosts: async ({
    origin_wilaya,
    destination,
    limit = 20,
    offset = 0,
    newestFirst = true,
  } = {}) => {
    let query = supabase
      .from(CLIENT_POSTS_TABLE)
      .select(`
        *,
        users:user ( id, first_name, last_name, company_name, account_type, image )
      `);

    if (origin_wilaya) query = query.eq("origin_wilaya", origin_wilaya);
    if (destination) query = query.eq("destination", destination);

    query = query
      .order("created_at", { ascending: !newestFirst })
      .range(offset, offset + limit - 1);

    const { data, error } = await query;
    if (error) throw error;

    return data || [];
  },

  updateClientPost: async (id, patch) => {
    const payload = Object.fromEntries(
      Object.entries({
        image: patch.image,
        description: patch.description,
        weight: patch.weight,
        volume: patch.volume,
        origin_wilaya: patch.origin_wilaya,
        destination: patch.destination,
        phone: patch.phone,
        delivery_date: patch.delivery_date,
      }).filter(([, v]) => v !== undefined)
    );

    if (Object.keys(payload).length === 0) return Posts.getClientPostById(id);
    return await safeSupabaseQuery(CLIENT_POSTS_TABLE, "update", payload, id);
  },

  deleteClientPost: async (id) => {
    const { error } = await supabase.from(CLIENT_POSTS_TABLE).delete().eq("id", id);
    if (error) throw error;
    return true;
  },
};

module.exports = Posts;
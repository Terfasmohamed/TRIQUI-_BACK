const supabase = require("../config/supabase");

const SHIPPER_POSTS_TABLE = process.env.SUPABASE_SHIPPER_POSTS_TABLE || "shipper_post";
const CLIENT_POSTS_TABLE = process.env.SUPABASE_CLIENT_POSTS_TABLE || "client_post";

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
    };

    const { data, error } = await supabase
      .from(SHIPPER_POSTS_TABLE)
      .insert(payload)
      .select("*")
      .single();

    if (error) throw error;
    return data;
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
        users:user ( id, first_name, last_name, company_name, account_type, profile_picture_url )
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
      }).filter(([, v]) => v !== undefined)
    );

    if (Object.keys(payload).length === 0) return Posts.getShipperPostById(id);

    const { data, error } = await supabase
      .from(SHIPPER_POSTS_TABLE)
      .update(payload)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return data;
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
    };

    const { data, error } = await supabase
      .from(CLIENT_POSTS_TABLE)
      .insert(payload)
      .select("*")
      .single();

    if (error) throw error;
    return data;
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
        users:user ( id, first_name, last_name, company_name, account_type, profile_picture_url )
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
      }).filter(([, v]) => v !== undefined)
    );

    if (Object.keys(payload).length === 0) return Posts.getClientPostById(id);

    const { data, error } = await supabase
      .from(CLIENT_POSTS_TABLE)
      .update(payload)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return data;
  },

  deleteClientPost: async (id) => {
    const { error } = await supabase.from(CLIENT_POSTS_TABLE).delete().eq("id", id);
    if (error) throw error;
    return true;
  },
};

module.exports = Posts;
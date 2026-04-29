require('dotenv').config();
const supabase = require("./config/supabase");

async function checkBucket() {
  console.log("🔍 Vérification du bucket 'photos'...");
  
  const { data: buckets, error } = await supabase.storage.listBuckets();
  
  if (error) {
    console.error("❌ Erreur lors de la récupération des buckets :", error.message);
    return;
  }

  const photosBucket = buckets.find(b => b.name === 'photos');
  
  if (!photosBucket) {
    console.log("❌ Le bucket 'photos' n'existe pas !");
  } else {
    console.log("✅ Bucket trouvé !");
    console.log("Public :", photosBucket.public);
    
    if (!photosBucket.public) {
      console.log("⚠️ Le bucket n'est pas public. Tentative de passage en public...");
      await supabase.storage.updateBucket('photos', { public: true });
      console.log("✅ Bucket passé en public.");
    }
  }
}

checkBucket();

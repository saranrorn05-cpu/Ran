"use strict";
(function (global) {
    const STORAGE_KEY = "kc_store_language";
    const PAIRS = [
  [
    "ទំព័រដើម",
    "Home"
  ],
  [
    "ទំពរដើម",
    "Home"
  ],
  [
    "ដើម",
    "Home"
  ],
  [
    "ទំព័រដើមហាង",
    "Store home"
  ],
  [
    "ជំពូក",
    "Categories"
  ],
  [
    "ដាក់លក់",
    "Sell"
  ],
  [
    "សារ",
    "Messages"
  ],
  [
    "គណនី",
    "Account"
  ],
  [
    "កន្ត្រក",
    "Cart"
  ],
  [
    "កន្ត្រកទំនិញ",
    "Shopping cart"
  ],
  [
    "មើលកន្ត្រក",
    "View cart"
  ],
  [
    "ចូលគណនី",
    "Login"
  ],
  [
    "ចាកចេញពីគណនី (Logout)",
    "Logout"
  ],
  [
    "ចាកចេញពីសម័យកាលបច្ចុប្បន្ន",
    "Sign out of this session"
  ],
  [
    "គណនីអតិថិជន",
    "Customer account"
  ],
  [
    "អតិថិជន",
    "Customer"
  ],
  [
    "ភាសា & រូបិយប័ណ្ណ",
    "Language & currency"
  ],
  [
    "ភាសា & រូបិយប័ណ្ណ (Language)",
    "Language & currency"
  ],
  [
    "កំណត់ភាសាបង្ហាញក្នុងកម្មវិធី",
    "Choose the app display language"
  ],
  [
    "ភាសា: ខ្មែរ | USD $",
    "Language: English | USD $"
  ],
  [
    "បិទ",
    "Close"
  ],
  [
    "ឈ្មោះ",
    "Name"
  ],
  [
    "ឈ្មោះអតិថិជន",
    "Customer name"
  ],
  [
    "លេខទូរស័ព្ទ",
    "Phone number"
  ],
  [
    "លេខទូរស័ព្ទ:",
    "Phone number:"
  ],
  [
    "💳 កាបូបប្រាក់ & ពិន្ទុ",
    "💳 Wallet & points"
  ],
  [
    "Top Up / ដកប្រាក់",
    "Top up / withdraw"
  ],
  [
    "សមតុល្យ",
    "Balance"
  ],
  [
    "ពិន្ទុសន្សំ",
    "Reward points"
  ],
  [
    "ដឹកមិនជោគជ័យ",
    "Failed deliveries"
  ],
  [
    "ផ្ទាំងគ្រប់គ្រងកសិដ្ឋាន (Farm Manager)",
    "Farm Manager dashboard"
  ],
  [
    "គ្រប់គ្រងទំនិញ ការបញ្ជាទិញ និងរបាយការណ៍",
    "Manage products, orders and reports"
  ],
  [
    "ប្រវត្តិការបញ្ជាទិញ (Order History)",
    "Order history"
  ],
  [
    "ប្រវត្តិការបញ្ជាទិញ",
    "Order history"
  ],
  [
    "ពិនិត្យការបញ្ជាទិញ និងស្ថានភាពដឹកជញ្ជូន",
    "Check orders and delivery status"
  ],
  [
    "ការកំណត់គណនី (Profile Settings)",
    "Profile settings"
  ],
  [
    "កែប្រែឈ្មោះ លេខទូរស័ព្ទ និងរូបភាព",
    "Edit name, phone number and photo"
  ],
  [
    "ផ្លាស់ប្ដូរពាក្យសម្ងាត់ (Password)",
    "Change password"
  ],
  [
    "ការពារសុវត្ថិភាពគណនីរបស់អ្នក",
    "Keep your account secure"
  ],
  [
    "កម្មវិធីណែនាំមិត្តភក្ដិ (Referral)",
    "Referral program"
  ],
  [
    "កម្មវិធីណែនាំមិត្តភក្ដិ",
    "Referral program"
  ],
  [
    "ទទួលបាន 10 ពិន្ទុពេលមិត្តភក្ដិចុះឈ្មោះ",
    "Earn 10 points when a friend registers"
  ],
  [
    "ទំនិញថ្មីៗ",
    "Recent orders"
  ],
  [
    "កំពុងទាញយកទិន្នន័យ...",
    "Loading data..."
  ],
  [
    "កំពុងទាញយក...",
    "Loading..."
  ],
  [
    "កែប្រែព័ត៌មានផ្ទាល់ខ្លួន",
    "Edit personal information"
  ],
  [
    "រក្សាទុកការកែប្រែ",
    "Save changes"
  ],
  [
    "ផ្លាស់ប្ដូរពាក្យសម្ងាត់",
    "Change password"
  ],
  [
    "ពាក្យសម្ងាត់បច្ចុប្បន្ន",
    "Current password"
  ],
  [
    "ពាក្យសម្ងាត់ថ្មី",
    "New password"
  ],
  [
    "ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច 6 តួអក្សរ",
    "Password must contain at least 6 characters"
  ],
  [
    "បញ្ជាក់ពាក្យសម្ងាត់ថ្មី",
    "Confirm new password"
  ],
  [
    "ពាក្យសម្ងាត់មិនផ្ទៀងផ្ទាត់គ្នាទេ",
    "Passwords do not match"
  ],
  [
    "ប្ដូរពាក្យសម្ងាត់",
    "Change password"
  ],
  [
    "ចែករំលែកតំណនេះទៅមិត្តភក្ដិ។ ពេលមិត្តភក្ដិចុះឈ្មោះដោយប្រើកូដរបស់អ្នក អ្នកទាំងពីរនឹងទទួលបាន",
    "Share this link with friends. When a friend registers with your code, you both receive"
  ],
  [
    "+10 ពិន្ទុ",
    "+10 points"
  ],
  [
    "ក្នុងកាបូបប្រាក់។",
    "in your wallet."
  ],
  [
    "ចម្លង",
    "Copy"
  ],
  [
    "បញ្ចូលប្រាក់ / ដកប្រាក់ (Top Up)",
    "Top up / withdraw"
  ],
  [
    "🏦 ជម្រើសទូទាត់រហ័ស",
    "🏦 Quick payment options"
  ],
  [
    "លោកអ្នកអាចបញ្ចូលប្រាក់តាមរយៈ",
    "You can top up via"
  ],
  [
    "ឬ",
    "or"
  ],
  [
    "ដោយស្វ័យប្រវត្តិនៅពេល Checkout ឬទំនាក់ទំនងផ្នែកគាំទ្រ។",
    "automatically at checkout, or contact support."
  ],
  [
    "📞 សេវាបម្រើអតិថិជន ២៤/៧",
    "📞 Customer support 24/7"
  ],
  [
    "យល់ព្រម",
    "OK"
  ],
  [
    "រង់ចាំ",
    "Pending"
  ],
  [
    "បានបញ្ចប់",
    "Completed"
  ],
  [
    "បានដឹកជញ្ជូន",
    "Delivered"
  ],
  [
    "កំពុងដឹកជញ្ជូន",
    "Delivering"
  ],
  [
    "កំពុងរៀបចំ",
    "Preparing"
  ],
  [
    "បានបញ្ជាក់",
    "Confirmed"
  ],
  [
    "បានបោះបង់",
    "Cancelled"
  ],
  [
    "មកយកផ្ទាល់",
    "Pickup"
  ],
  [
    "ដឹកជញ្ជូន",
    "Delivery"
  ],
  [
    "ហូបផ្ទាល់",
    "Dine-in"
  ],
  [
    "បង់ប្រាក់រួច",
    "Paid"
  ],
  [
    "មិនទាន់បង់ប្រាក់",
    "Unpaid"
  ],
  [
    "បរាជ័យ",
    "Failed"
  ],
  [
    "សងប្រាក់វិញ",
    "Refund"
  ],
  [
    "ស្វែងរក",
    "Search"
  ],
  [
    "ស្វែងរកទំនិញ",
    "Search products"
  ],
  [
    "ស្វែងរក ជី, ថ្នាំ, ពូជ, ម្ហូប...",
    "Search fertilizers, seeds, food..."
  ],
  [
    "ទំនិញស្រដៀង",
    "Matching products"
  ],
  [
    "កំពុងទាញបញ្ជីទំនិញ...",
    "Loading products..."
  ],
  [
    "រកមិនឃើញឈ្មោះទំនិញស្រដៀងទេ",
    "No matching product names"
  ],
  [
    "គ្រប់ទីតាំង",
    "All locations"
  ],
  [
    "ភ្នំពេញ",
    "Phnom Penh"
  ],
  [
    "កណ្ដាល",
    "Kandal"
  ],
  [
    "កណ្តាល",
    "Kandal"
  ],
  [
    "សៀមរាប",
    "Siem Reap"
  ],
  [
    "កំពង់ចាម",
    "Kampong Cham"
  ],
  [
    "បាត់ដំបង",
    "Battambang"
  ],
  [
    "តាកែវ",
    "Takeo"
  ],
  [
    "កំពត",
    "Kampot"
  ],
  [
    "ខេត្តផ្សេងៗ",
    "Other provinces"
  ],
  [
    "បន្ទាយមានជ័យ",
    "Banteay Meanchey"
  ],
  [
    "កំពង់ឆ្នាំង",
    "Kampong Chhnang"
  ],
  [
    "កំពង់ស្ពឺ",
    "Kampong Speu"
  ],
  [
    "កំពង់ធំ",
    "Kampong Thom"
  ],
  [
    "កែប",
    "Kep"
  ],
  [
    "កោះកុង",
    "Koh Kong"
  ],
  [
    "ក្រចេះ",
    "Kratie"
  ],
  [
    "មណ្ឌលគិរី",
    "Mondulkiri"
  ],
  [
    "ឧត្តរមានជ័យ",
    "Oddar Meanchey"
  ],
  [
    "ប៉ៃលិន",
    "Pailin"
  ],
  [
    "ព្រះសីហនុ",
    "Preah Sihanouk"
  ],
  [
    "ព្រះវិហារ",
    "Preah Vihear"
  ],
  [
    "ព្រៃវែង",
    "Prey Veng"
  ],
  [
    "ពោធិ៍សាត់",
    "Pursat"
  ],
  [
    "រតនគិរី",
    "Ratanakiri"
  ],
  [
    "ស្ទឹងត្រែង",
    "Stung Treng"
  ],
  [
    "ស្វាយរៀង",
    "Svay Rieng"
  ],
  [
    "ត្បូងឃ្មុំ",
    "Tboung Khmum"
  ],
  [
    "មេរៀនកសិកម្ម",
    "Farming lessons"
  ],
  [
    "ចំណូលចិត្ត",
    "Favorites"
  ],
  [
    "ប្រូម៉ូសិន 0-50%",
    "Promotions 0–50%"
  ],
  [
    "ពិសេស 50-100%",
    "Special offers 50–100%"
  ],
  [
    "ការផ្តល់ជូនពិសេស 50-100%",
    "Special offers 50–100%"
  ],
  [
    "ទាក់ទងយើងខ្ញុំ",
    "Contact us"
  ],
  [
    "ទំនាក់ទំនងយើងខ្ញុំ",
    "Contact us"
  ],
  [
    "ដឹកជញ្ជូនរហ័ស",
    "Fast delivery"
  ],
  [
    "ទាំងអស់",
    "All"
  ],
  [
    "ជម្រើសប្រភេទ",
    "Browse categories"
  ],
  [
    "ទំនិញទាំងអស់",
    "All products"
  ],
  [
    "ម្ហូប & ភេសជ្ជៈ",
    "Food & drinks"
  ],
  [
    "ជី & ថ្នាំកសិកម្ម",
    "Fertilizers & crop care"
  ],
  [
    "គ្រាប់ពូជដំណាំ",
    "Crop seeds"
  ],
  [
    "ពូជដំណាំ",
    "Crop seeds"
  ],
  [
    "ពូជសត្វចិញ្ចឹម",
    "Livestock breeds"
  ],
  [
    "មេរៀន & ការថែទាំ",
    "Lessons & care"
  ],
  [
    "ល្បឿនដឹក",
    "Delivery speed"
  ],
  [
    "លឿន",
    "Fast"
  ],
  [
    "ធម្មតា",
    "Standard"
  ],
  [
    "ដឹកឥតគិតថ្លៃ",
    "Free delivery"
  ],
  [
    "បញ្ជាទិញចាប់ពី 3 មុខឡើង",
    "Order 3 or more items"
  ],
  [
    "មើលព័ត៌មាន",
    "View details"
  ],
  [
    "កសិកម្ម & ពូជសត្វ",
    "Agriculture & livestock"
  ],
  [
    "មេរៀន & បច្ចេកទេស",
    "Lessons & techniques"
  ],
  [
    "ទំនិញទូទៅ",
    "All goods"
  ],
  [
    "សេវាដឹកជញ្ជូន",
    "Delivery services"
  ],
  [
    "ប្រូម៉ូសិនពិសេស",
    "Special promotions"
  ],
  [
    "ទំនិញ & មេរៀនពេញនិយម",
    "Popular products & lessons"
  ],
  [
    "មជ្ឈមណ្ឌលមេរៀន",
    "Learning center"
  ],
  [
    "មុខម្ហូប និងសម្ភារចំណូលចិត្ត",
    "Favorite products"
  ],
  [
    "ត្រឡប់ទៅ Menu",
    "Back to menu"
  ],
  [
    "គោលការណ៍ណែនាំ & ការអនុវត្តសំខាន់ៗ",
    "Key guidance & practices"
  ],
  [
    "មើលមេរៀនផ្សេងទៀត",
    "View more lessons"
  ],
  [
    "ម្ហូបឆ្ងាញ់ក្តៅៗ 100%",
    "100% fresh hot food"
  ],
  [
    "អនាម័យខ្ពស់",
    "High hygiene standards"
  ],
  [
    "ពូជ & ជីកសិកម្មស្តង់ដារ",
    "Quality seeds & fertilizers"
  ],
  [
    "គុណភាពខ្ពស់",
    "High quality"
  ],
  [
    "ដឹកជញ្ជូនរហ័សទាន់ចិត្ត",
    "Fast, reliable delivery"
  ],
  [
    "ជំនួយ 24/7",
    "24/7 support"
  ],
  [
    "ការគាំទ្រ ២៤/៧",
    "24/7 support"
  ],
  [
    "ដាក់លក់ទំនិញ / កសិផល",
    "Sell products / farm goods"
  ],
  [
    "ផ្សព្វផ្សាយទំនិញ និងផលិតផលរបស់អ្នកលើ K&C Store",
    "List your products on K&C Store"
  ],
  [
    "ឈ្មោះទំនិញ *",
    "Product name *"
  ],
  [
    "ប្រភេទ *",
    "Category *"
  ],
  [
    "ជីកសិកម្ម",
    "Fertilizers"
  ],
  [
    "ថ្នាំកសិកម្ម",
    "Crop care"
  ],
  [
    "ទីតាំង *",
    "Location *"
  ],
  [
    "តម្លៃ ($ USD) *",
    "Price ($ USD) *"
  ],
  [
    "ខ្នាត (Unit)",
    "Unit"
  ],
  [
    "លេខទូរស័ព្ទ ឬ Telegram *",
    "Phone or Telegram *"
  ],
  [
    "តំណភ្ជាប់រូបភាព (Image URL)",
    "Image URL"
  ],
  [
    "ពិពណ៌នាបន្ថែម",
    "Additional description"
  ],
  [
    "ផ្សាយលក់ឥឡូវនេះ",
    "Publish listing"
  ],
  [
    "ចូលទៅកាន់ផ្ទាំងគ្រប់គ្រងកសិដ្ឋាន (Farm Dashboard)",
    "Open farm dashboard"
  ],
  [
    "ព័ត៌មាន Order",
    "Order details"
  ],
  [
    "ប្រវត្តិ",
    "History"
  ],
  [
    "មើលប្រវត្តិការបញ្ជាទិញ ស្ថានភាព ទីតាំង និងវិក្កយបត្ររបស់អ្នក។",
    "View your order history, status, location and receipts."
  ],
  [
    "សម្អាត",
    "Clear"
  ],
  [
    "បង់ប្រាក់",
    "Checkout"
  ],
  [
    "ព័ត៌មាន",
    "Information"
  ],
  [
    "ជោគជ័យ",
    "Success"
  ],
  [
    "ពិនិត្យផលិតផល និងចំនួន មុនពេលបញ្ជាទិញ។",
    "Review products and quantities before ordering."
  ],
  [
    "សរុបការបញ្ជាទិញ",
    "Order summary"
  ],
  [
    "ទិញ 3 មុខឡើងទៅ ដឹកជញ្ជូនឥតគិតថ្លៃ",
    "Free delivery on 3 or more items"
  ],
  [
    "បន្ថែម 3 មុខទៀត ដើម្បីទទួលបាន Free Delivery។",
    "Add 3 more items for free delivery."
  ],
  [
    "បន្ថែមផលិតផល",
    "Add products"
  ],
  [
    "តម្លៃម្ហូប",
    "Subtotal"
  ],
  [
    "បញ្ចុះតម្លៃ",
    "Discount"
  ],
  [
    "ថ្លៃដឹកជញ្ជូន",
    "Delivery fee"
  ],
  [
    "សរុប",
    "Total"
  ],
  [
    "សរុប:",
    "Total:"
  ],
  [
    "បន្ទាប់",
    "Next"
  ],
  [
    "ត្រឡប់",
    "Back"
  ],
  [
    "ជ្រើសរើសរបៀបទទួលម្ហូប",
    "Choose fulfillment method"
  ],
  [
    "ដឹកតាម Delivery",
    "Delivery"
  ],
  [
    "បង្ហាញអាសយដ្ឋាន និងទីតាំង Map",
    "Provide address and map location"
  ],
  [
    "បង្ហាញលេខតុសម្រាប់ហាង",
    "Enter your table number"
  ],
  [
    "បង្ហាញម៉ោងមកយកម្ហូប",
    "Enter pickup time"
  ],
  [
    "ព័ត៌មាន និងការទូទាត់",
    "Details & payment"
  ],
  [
    "បញ្ចូលព័ត៌មានទំនាក់ទំនង និងវិធីទទួលម្ហូប។",
    "Enter contact and fulfillment information."
  ],
  [
    "អាសយដ្ឋាន",
    "Address"
  ],
  [
    "រាជធានី/ខេត្ត",
    "Province/city"
  ],
  [
    "ជ្រើសរាជធានី ឬខេត្ត",
    "Select province or city"
  ],
  [
    "ទីតាំងដឹកជញ្ជូន",
    "Delivery location"
  ],
  [
    "មិនទាន់កំណត់ទីតាំង",
    "Location not set"
  ],
  [
    "ប្រើ GPS ឬបិទភ្ជាប់កូអរដោនេពីផែនទី។",
    "Use GPS or paste map coordinates."
  ],
  [
    "កូអរដោនេពីផែនទី (ជាជម្រើស)",
    "Map coordinates (optional)"
  ],
  [
    "ប្រើកូអរដោនេនេះ",
    "Use these coordinates"
  ],
  [
    "បើកផែនទីរកទីតាំង",
    "Open map to find location"
  ],
  [
    "សូមបញ្ជាក់តំបន់ដឹកជាមួយហាង។ ការជ្រើសខេត្តមិនបញ្ជាក់ថាហាងដឹកដល់ទេ។",
    "Confirm delivery coverage with the store. Selecting a province does not guarantee delivery."
  ],
  [
    "មើលលើ Map",
    "View on map"
  ],
  [
    "ជម្រើសទទួលម្ហូប",
    "Fulfillment options"
  ],
  [
    "បញ្ជូនទៅទីតាំងរបស់អ្នក",
    "Deliver to your location"
  ],
  [
    "បញ្ចូលលេខតុសម្រាប់ហាង",
    "Enter the restaurant table number"
  ],
  [
    "កំណត់ម៉ោងមកយកម្ហូប",
    "Schedule pickup time"
  ],
  [
    "ម៉ោងមកយក",
    "Pickup time"
  ],
  [
    "លេខតុ",
    "Table number"
  ],
  [
    "ជម្រើសទូទាត់",
    "Payment options"
  ],
  [
    "បង់ពេលម្ហូបដល់",
    "Pay on delivery"
  ],
  [
    "អ្នកដឹកបង្ហាញ QR ពេលម្ហូបដល់",
    "Driver shows QR on delivery"
  ],
  [
    "ទិញម្តងបាន +5 points, 100 points = $1",
    "Earn 5 points per order, 100 points = $1"
  ],
  [
    "ប្រើ",
    "Apply"
  ],
  [
    "បញ្ចូល Promo Code ដើម្បីពិនិត្យការបញ្ចុះតម្លៃ។",
    "Enter a promo code to check the discount."
  ],
  [
    "បញ្ជាទិញ",
    "Place order"
  ],
  [
    "កំពុងរង់ចាំការទូទាត់...",
    "Waiting for payment..."
  ],
  [
    "សូមស្កេន QR និងបង់ប្រាក់។ ប្រព័ន្ធនឹងពិនិត្យម្តងក្រោយ 30 វិនាទី។",
    "Scan the QR and pay. The system checks again after 30 seconds."
  ],
  [
    "ការធានាអតិថិជន ១០០%",
    "100% customer guarantee"
  ],
  [
    "ផលិតផលដើម ១០០%",
    "100% genuine products"
  ],
  [
    "តម្លៃសមរម្យ",
    "Fair prices"
  ],
  [
    "ដឹកជញ្ជូនឥតគិតថ្លៃ 3 មុខឡើងទៅ",
    "Free delivery on 3+ items"
  ],
  [
    "ប្រភេទផលិតផល",
    "Product categories"
  ],
  [
    "ប្រភេទកសិផល",
    "Agricultural categories"
  ],
  [
    "ស្វាគមន៍មកកាន់ K&C Store",
    "Welcome to K&C Store"
  ],
  [
    "គ្រឿងផ្សំ & ពត៌មានបន្ថែម",
    "Ingredients & details"
  ],
  [
    "គ្រឿងផ្សំ & ព័ត៌មានបន្ថែម",
    "Ingredients & details"
  ],
  [
    "បរិមាណ",
    "Quantity"
  ],
  [
    "មានក្នុងស្តុក",
    "In stock"
  ],
  [
    "អស់ស្តុក",
    "Out of stock"
  ],
  [
    "ដាក់កន្ត្រក",
    "Add to cart"
  ],
  [
    "បន្ថែមទៅកន្ត្រក",
    "Add to cart"
  ],
  [
    "ទិញឥឡូវនេះ",
    "Buy now"
  ],
  [
    "ដឹកជញ្ជូនឥតគិតថ្លៃ លើការបញ្ជាទិញលើសពី $20",
    "Free delivery on orders over $20"
  ],
  [
    "ដឹកជញ្ជូនក្តៅៗ 15–25 នាទី",
    "Hot delivery in 15–25 minutes"
  ],
  [
    "អ្នកចូលចិត្ត",
    "Favorites"
  ],
  [
    "ព័ត៌មានអាហារូបត្ថម្ភ",
    "Nutrition information"
  ],
  [
    "ទម្ងន់",
    "Weight"
  ],
  [
    "កាឡូរី",
    "Calories"
  ],
  [
    "ពេលរៀបចំ",
    "Preparation time"
  ],
  [
    "ការវាយតម្លៃពីអតិថិជន",
    "Customer reviews"
  ],
  [
    "មើលទាំងអស់",
    "View all"
  ],
  [
    "មុខម្ូបស្រដៀងគ្នា",
    "Related products"
  ],
  [
    "មុខម្ហូបស្រដៀងគ្នា",
    "Related products"
  ],
  [
    "ទំនិញស្រដៀងគ្នា",
    "Related products"
  ],
  [
    "ម៉នុយអាហារ",
    "Menu"
  ],
  [
    "បានបញ្ជា",
    "Ordered"
  ],
  [
    "ប្រព័ន្ធគ្រប់គ្រងកសិដ្ឋានទំនើប & ទីផ្សារកសិផលធម្មជាតិ",
    "Modern farm management & agricultural marketplace"
  ],
  [
    "កិច្ចការបុគ្គលិក",
    "Staff tasks"
  ],
  [
    "ចូលគណនី K&C Store",
    "Sign in to K&C Store"
  ],
  [
    "ចូលដោយអ៊ីមែល និងពាក្យសម្ងាត់គណនីរបស់អ្នក។ ប្រព័ន្ធនឹងបើកផ្ទាំងតាមតួនាទីគណនី។",
    "Sign in with your email and password. Your role determines which page opens."
  ],
  [
    "ផ្ញើ OTP ម្តងទៀត",
    "Resend OTP"
  ],
  [
    "មិនឃើញ email? សូមពិនិត្យ Spam / Promotions ផង។",
    "No email? Please check Spam / Promotions."
  ],
  [
    "សូមស្វាគមន៍",
    "Welcome back"
  ],
  [
    "ចុះឈ្មោះ",
    "Register"
  ],
  [
    "ពាក្យសម្ងាត់",
    "Password"
  ],
  [
    "អ៊ីមែល",
    "Email"
  ],
  [
    "ភ្លេចពាក្យសម្ងាត់?",
    "Forgot password?"
  ],
  [
    "បញ្ជាក់ Gmail",
    "Confirm Gmail"
  ],
  [
    "មជ្ឈមណ្ឌលចំណេះដឹង & បច្ចេកទេសកសិកម្ម",
    "Farming knowledge & techniques center"
  ],
  [
    "មេរៀនទាំងអស់",
    "All lessons"
  ],
  [
    "បច្ចេកទេសដំណាំ",
    "Crop techniques"
  ],
  [
    "ការចិញ្ចឹមសត្វ",
    "Livestock care"
  ],
  [
    "កំពុងផ្ទុកមេរៀនកសិកម្ម...",
    "Loading farming lessons..."
  ],
  [
    "គោលការណ៍ណែនាំ និងការអនុវត្តសំខាន់ៗ",
    "Key guidance and practices"
  ],
  [
    "វីដេអូសម្រាប់មេរៀននេះ",
    "Lesson video"
  ],
  [
    "ចូលគណនីដើម្បីមើលវីដេអូ",
    "Sign in to watch the video"
  ],
  [
    "ចាក់វីដេអូនៅទីនេះ",
    "Play video here"
  ],
  [
    "បើកលើ YouTube",
    "Open on YouTube"
  ],
  [
    "មើលសម្ភារកសិកម្មពាក់ព័ន្ធ",
    "View related farm supplies"
  ],
  [
    "បោះបង់",
    "Cancel"
  ],
  [
    "ផ្ញើសារឥឡូវនេះ",
    "Send message"
  ],
  [
    "ឈ្មោះពេញ *",
    "Full name *"
  ],
  [
    "អាសយដ្ឋានអ៊ីមែល *",
    "Email address *"
  ],
  [
    "ខ្លឹមសារសារ *",
    "Message *"
  ],
  [
    "ទូរស័ព្ទមកយើង",
    "Call us"
  ],
  [
    "ខលឥឡូវនេះ",
    "Call now"
  ],
  [
    "អ៊ីមែលជំនួយ",
    "Support email"
  ],
  [
    "ផ្ញើអ៊ីមែល",
    "Send email"
  ],
  [
    "ម៉ោងធ្វើការ",
    "Business hours"
  ],
  [
    "តាមដានការបញ្ជាទិញ",
    "Track order"
  ],
  [
    "ស្តាប់សំឡេង",
    "Listen"
  ],
  [
    "កំពុងទាញយកសកម្មភាពដឹកជញ្ជូន...",
    "Loading delivery activity..."
  ],
  [
    "មើល Checkout",
    "View checkout"
  ],
  [
    "ផ្តល់មតិយោបល់លើការបញ្ជាទិញ",
    "Review your order"
  ],
  [
    "ការវាយតម្លៃទូទៅលើសេវាកម្ម",
    "Overall service rating"
  ],
  [
    "បន្ថែមរូបភាព",
    "Add photo"
  ],
  [
    "មតិយោបល់ទូទៅ (Feedback)",
    "Feedback"
  ],
  [
    "បណ្ដឹង / បញ្ហា (Complaint)",
    "Complaint"
  ],
  [
    "បន្ថែមរូបភាពភស្តុតាង",
    "Add photo evidence"
  ],
  [
    "បញ្ជូនមតិយោបល់ទាំងអស់",
    "Submit all feedback"
  ],
  [
    "សូមអរគុណ!",
    "Thank you!"
  ],
  [
    "ត្រឡប់ទៅទំព័រដើម",
    "Back to home"
  ],
  [
    "ទំនិញ",
    "Products"
  ],
  [
    "មិនទាន់បើកលក់",
    "Not yet for sale"
  ],
  [
    "ស្តុក",
    "Stock"
  ],
  [
    "មុខ",
    "items"
  ],
  [
    "គ្រឿង",
    "units"
  ],
  [
    "ដើម",
    "Home"
  ],
  [
    "ក្បាល",
    "head"
  ],
  [
    "ពូជសត្វ",
    "Livestock"
  ],
  [
    "ឧបករណ៍កសិកម្ម",
    "Farm equipment"
  ],
  [
    "កូនឈើ និងផ្កា",
    "Seedlings & flowers"
  ],
  [
    "ម្ហូប",
    "Food"
  ],
  [
    "កសិកម្ម",
    "Agriculture"
  ],
  [
    "មិនមានផលិតផលត្រូវនឹង filter នេះទេ។",
    "No products match these filters."
  ],
  [
    "មិនមានមេរៀនត្រូវនឹងការស្វែងរកនេះទេ។",
    "No lessons match this search."
  ],
  [
    "ព្យាយាមម្ដងទៀត",
    "Try again"
  ],
  [
    "មិនអាចទាញយកទិន្នន័យផលិតផលបានទេ។ សូមពិនិត្យ Server ឬ Database។",
    "Could not load products. Please try again."
  ],
  [
    "K&C Store - ផ្សារកសិកម្ម និងអាហារ",
    "K&C Store - Agriculture & food marketplace"
  ],
  [
    "K&C Store - គណនី & កសិដ្ឋាន",
    "K&C Store - Account & farm"
  ],
  [
    "K&C Store - ព័ត៌មានមុខម្ហូប",
    "K&C Store - Product details"
  ],
  [
    "កន្ត្រកទំនិញ - K&C Store",
    "Shopping cart - K&C Store"
  ],
  [
    "K&C Store - ប្រវត្តិការកុម្ម៉ង់",
    "K&C Store - Order history"
  ],
  [
    "K&C Store - ចូលគណនី",
    "K&C Store - Login"
  ],
  [
    "K&C Store - មេរៀន និងការថែទាំកសិកម្ម",
    "K&C Store - Farming lessons & care"
  ],
  [
    "K&C Store - ទំនាក់ទំនងយើងខ្ញុំ",
    "K&C Store - Contact us"
  ],
  [
    "K&C Store - ការទូទាត់ជោគជ័យ",
    "K&C Store - Payment success"
  ],
  [
    "K&C Store - ប្រូម៉ូសិនដឹកជញ្ជូនឥតគិតថ្លៃ",
    "K&C Store - Free delivery promotion"
  ],
  [
    "K&C Store - ផ្តល់មតិយោបល់លើការបញ្ជាទិញ",
    "K&C Store - Order feedback"
  ],
  [
    "K&C Store | ផ្គត់ផ្គង់ម្ហូបអាហារឆ្ងាញ់ៗ ជី ថ្នាំ ពូជកសិកម្ម និងបច្ចេកទេសដាំដុះ-ចិញ្ចឹមសត្វ | ដឹកជញ្ជូនរហ័សទាន់ចិត្ត ២៥ ខេត្ត/ក្រុង 📞 012 345 678",
    "K&C Store | Food, fertilizers, crop care, seeds & farming techniques | Fast delivery across 25 provinces/cities 📞 012 345 678"
  ],
  [
    "សូមស្វាគមន៍មកកាន់ K&C Store | ផ្គត់ផ្គង់ម្ហូបអាហារឆ្ងាញ់ៗ ជី ថ្នាំ ពូជកសិកម្ម និងបច្ចេកទេសដាំដុះ-ចិញ្ចឹមសត្វ | ដឹកជញ្ជូនរហ័សទាន់ចិត្ត ២៥ ខេត្ត/ក្រុង 📞 012 345 678",
    "Welcome to K&C Store | Food, fertilizers, crop care, seeds & farming techniques | Fast delivery across 25 provinces/cities 📞 012 345 678"
  ],
  [
    "ដឹកជញ្ជូនឥតគិតថ្លៃ ចាប់ពី 3 មុខឡើងទៅ | K&C Store",
    "Free delivery on 3+ items | K&C Store"
  ],
  [
    "ដឹកជញ្ជូនឥតគិតថ្លៃ ចាប់ពី 3 មុខឡើងទៅ",
    "Free delivery on 3+ items"
  ],
  [
    "សូមស្វាគមន៍មកកាន់ K&C Store - ផ្គត់ផ្គង់ជី ពូជដំណាំ ថ្នាំកសិកម្ម និងពូជសត្វគុណភាពខ្ពស់ | មេរៀនកសិកម្មឥតគិតថ្លៃ | ដឹកជញ្ជូនរហ័សដល់កសិដ្ឋាន",
    "Welcome to K&C Store - quality fertilizers, seeds, crop care and livestock | Free farming lessons | Fast farm delivery"
  ],
  [
    "គោលការណ៍ណែនាំ & ការអនុវត្តសំខាន់ៗ",
    "Key guidance & practices"
  ],
  [
    "មិនទាន់មានការបញ្ជាទិញទេ",
    "No orders yet"
  ],
  [
    "កន្ត្រករបស់អ្នកទទេ",
    "Your cart is empty."
  ],
  [
    "មិនមានទំនិញនៅក្នុងកន្ត្រកទេ",
    "Your cart is empty."
  ],
  [
    "គណនីរបស់ខ្ញុំ",
    "My Account"
  ],
  [
    "មុខទំនិញដែលចូលចិត្ត",
    "Favorite Foods"
  ],
  [
    "ប្រវត្តិទូទាត់",
    "Payment History"
  ],
  [
    "សៀវភៅអាសយដ្ឋាន",
    "Address Book"
  ],
  [
    "តាមដានកុម្ម៉ង់",
    "Order Tracking"
  ],
  [
    "ការបញ្ជាទិញរបស់ខ្ញុំ",
    "My Orders"
  ],
  [
    "ផ្ទាំងគ្រប់គ្រង",
    "Dashboard"
  ],
  [
    "មិនទាន់មានការបញ្ជាទិញ",
    "No orders yet"
  ],
  [
    "ចាប់ផ្តើមទិញទំនិញ",
    "Start shopping"
  ],
  [
    "ទំនិញចូលកន្ត្រកហើយ",
    "Added to cart"
  ],
  [
    "ចូលគណនីដោយ Google",
    "Login with Google"
  ],
  [
    "បង្ហាញពាក្យសម្ងាត់",
    "Show password"
  ],
  [
    "រក្សាទុក",
    "Save"
  ],
  [
    "អាសយដ្ឋានអ៊ីមែល",
    "Email address"
  ],
  [
    "លេខទូរស័ព្ទ ឬ Telegram",
    "Phone or Telegram"
  ],
  [
    "ជ្រើសរើស",
    "Select"
  ],
  [
    "បញ្ចូលឈ្មោះ",
    "Enter name"
  ],
  [
    "បញ្ជាក់ពាក្យសម្ងាត់",
    "Confirm password"
  ]
];
    const tidy = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
    const toEnglish = new Map(), toKhmer = new Map();
    for (const [km, en] of PAIRS) {
        toEnglish.set(tidy(km), en);
        if (!toKhmer.has(tidy(en))) toKhmer.set(tidy(en), km);
    }
    const unitPairs = {"គ្រឿង":"units","ក្បាល":"heads","ដើម":"plants","កញ្ចប់":"packs","ដុំ":"pieces","គីឡូ":"kg","ដប":"bottles","ថង់":"bags","ម៉ែត្រ":"m"};
    const unitReverse = Object.fromEntries(Object.entries(unitPairs).map(([k,v]) => [v,k]));
    function translateText(value, lang) {
        const raw = String(value ?? "");
        const key = tidy(raw);
        if (!key) return raw;
        let result = (lang === "en" ? toEnglish : toKhmer).get(key);
        if (result === undefined && lang === "en") {
            let m = key.match(/^ស្តុក[៖:]\s*([\d,.]+)\s*(.*)$/);
            if (m) result = "Stock: " + m[1] + (m[2] ? " " + (unitPairs[m[2]] || m[2]) : "");
            m = key.match(/^ទំនិញ\s*(\d+)\s*មុខ\s*·\s*អាចកម្មង់\s*(\d+)\s*·\s*អស់ស្តុក\s*(\d+)\s*·\s*មិនទាន់បើកលក់\s*(\d+)$/);
            if (m) result = "Products " + m[1] + " · Orderable " + m[2] + " · Out of stock " + m[3] + " · Not yet for sale " + m[4];
            m = key.match(/^(\d+)\s*មុខ$/); if (m) result = m[1] + " items";
            m = key.match(/^កន្ត្រក\s*(\d+)$/); if (m) result = "Cart " + m[1];
            m = key.match(/^បន្ថែមទៅកន្ត្រក\s+(.+)$/); if (m) result = "Add to cart: " + m[1];
            m = key.match(/^មើលព័ត៌មានលម្អិត\s+(.+)$/); if (m) result = "View details: " + m[1];
        }
        if (result === undefined && lang === "km") {
            let m = key.match(/^Stock:\s*([\d,.]+)\s*(.*)$/i);
            if (m) result = "ស្តុក៖ " + m[1] + (m[2] ? " " + (unitReverse[m[2]] || m[2]) : "");
            m = key.match(/^(\d+)\s+items?$/i); if (m) result = m[1] + " មុខ";
            m = key.match(/^Cart\s*(\d+)$/); if (m) result = "កន្ត្រក " + m[1];
            m = key.match(/^Bakong\s*\((Pending|Paid|Failed|Unpaid)\)$/);
            if (m) result = "Bakong (" + (toKhmer.get(m[1]) || m[1]) + ")";
        }
        if (result === undefined) return raw;
        return raw.match(/^\s*/)[0] + result + raw.match(/\s*$/)[0];
    }
    let language = "km";
    try { language = global.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "km"; } catch (_) {}
    const textCache = new WeakMap(), attrCache = new WeakMap();
    const SKIP_TEXT = "script,style,noscript,svg,code,pre,textarea,[contenteditable=true],#accountName,#accountEmail,#detailPageTitle,#fdBreadcrumbName,#fdSubtitle,.product-card h3,.product-search-name,[data-kc-lang-badge],[data-kc-language-toggle],#languageSection label";
    const SKIP_ATTR = "script,style,svg,[contenteditable=true],[data-kc-language-toggle],[data-kc-lang-badge],.product-card h3,.product-search-name,#detailPageTitle,#fdBreadcrumbName,#fdSubtitle";
    function ignoredText(node) {
        const parent = node.parentElement;
        if (!parent || parent.closest(SKIP_TEXT)) return true;
        const option = parent.closest("option");
        return option && !option.hasAttribute("value");
    }
    function updateText(node) {
        if (ignoredText(node)) return;
        let old = textCache.get(node);
        if (!old || old.rendered !== node.data) old = { original: node.data, rendered: node.data };
        const next = translateText(old.original, language);
        old.rendered = next;
        textCache.set(node, old);
        if (node.data !== next) node.data = next;
    }
    function updateAttrs(element) {
        if (element.closest(SKIP_ATTR)) return;
        let records = attrCache.get(element);
        for (const attr of ["placeholder", "title", "aria-label"]) {
            const current = element.getAttribute(attr);
            if (current == null) continue;
            if (!records) { records = {}; attrCache.set(element, records); }
            let old = records[attr];
            if (!old || old.rendered !== current) old = { original: current, rendered: current };
            const next = translateText(old.original, language);
            old.rendered = next;
            records[attr] = old;
            if (current !== next) element.setAttribute(attr, next);
        }
    }
    function translateTree(root) {
        if (!root) return;
        if (root.nodeType === 3) { updateText(root); return; }
        if (root.nodeType !== 1 && root.nodeType !== 9) return;
        if (root.nodeType === 1) updateAttrs(root);
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) updateText(walker.currentNode);
        for (const el of root.querySelectorAll("[placeholder],[title],[aria-label]")) updateAttrs(el);
    }
    function reflectControls() {
        document.documentElement.lang = language;
        for (const radio of document.querySelectorAll('input[name="app_lang"]')) {
            if (radio.value !== "km" && radio.value !== "en") continue;
            radio.checked = radio.value === language;
            const label = radio.closest("label");
            if (label) {
                label.classList.toggle("border-blue-200", radio.checked);
                label.classList.toggle("bg-blue-50/50", radio.checked);
                label.classList.toggle("border-gray-100", !radio.checked);
            }
        }
        for (const badge of document.querySelectorAll("[data-kc-lang-badge]"))
            badge.textContent = language === "en" ? "🇬🇧 English ($)" : "🇰🇭 ខ្មែរ ($)";
        for (const button of document.querySelectorAll("[data-kc-language-toggle]")) {
            button.textContent = language === "en" ? "ខ្មែរ" : "EN";
            button.setAttribute("aria-label", language === "en" ? "ប្ដូរទៅភាសាខ្មែរ" : "Switch to English");
            button.setAttribute("title", language === "en" ? "Khmer" : "English");
        }
    }
    let originalTitle = "";
    function applyLanguage(next, persist = true) {
        language = next === "en" ? "en" : "km";
        if (persist) {
            try { global.localStorage.setItem(STORAGE_KEY, language); } catch (_) {}
        }
        reflectControls();
        translateTree(document.body);
        if (!originalTitle) originalTitle = document.title;
        document.title = translateText(originalTitle, language);
    }
    global.KCStoreLanguage = { translateText, getLanguage: () => language, setLanguage: applyLanguage };
    function initialize() {
        applyLanguage(language, false);
        document.addEventListener("change", (event) => {
            if (event.target.matches('input[name="app_lang"][value="en"],input[name="app_lang"][value="km"]')) applyLanguage(event.target.value);
        });
        document.addEventListener("click", (event) => {
            if (event.target.closest("[data-kc-language-toggle]")) applyLanguage(language === "en" ? "km" : "en");
        });
        global.addEventListener("storage", event => {
            if (event.key === STORAGE_KEY) applyLanguage(event.newValue === "en" ? "en" : "km", false);
        });
        const pending = new Set();
        let scheduled = false;
        const observer = new MutationObserver((changes) => {
            for (const change of changes) {
                if (change.type === "characterData" || change.type === "attributes") pending.add(change.target);
                else for (const node of change.addedNodes) pending.add(node);
            }
            if (!scheduled && pending.size) {
                scheduled = true;
                global.requestAnimationFrame(() => {
                    scheduled = false;
                    const roots = Array.from(pending); pending.clear();
                    for (const root of roots) if (root.isConnected) translateTree(root);
                });
            }
        });
        observer.observe(document.body, { subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:["placeholder","title","aria-label"] });
    }
    if (typeof document !== "undefined") {
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, {once:true});
        else initialize();
    }
})(typeof window !== "undefined" ? window : globalThis);

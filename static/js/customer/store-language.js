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
    "K&C Store | ផ្គត់ផ្គង់ម្ហូបអាហារឆ្ងាញ់ៗ ជី ថ្នាំ ពូជកសិកម្ម និងបច្ចេកទេសដាំដុះ-ចិញ្ចឹមសត្វ | ដឹកជញ្ជូនរហ័សទាន់ចិត្ត ២៥ ខេត្ត/ក្រុង 📞 087 515 222",
    "K&C Store | Food, fertilizers, crop care, seeds & farming techniques | Fast delivery across 25 provinces/cities 📞 087 515 222"
  ],
  [
    "សូមស្វាគមន៍មកកាន់ K&C Store | ផ្គត់ផ្គង់ម្ហូបអាហារឆ្ងាញ់ៗ ជី ថ្នាំ ពូជកសិកម្ម និងបច្ចេកទេសដាំដុះ-ចិញ្ចឹមសត្វ | ដឹកជញ្ជូនរហ័សទាន់ចិត្ត ២៥ ខេត្ត/ក្រុង 📞 087 515 222",
    "Welcome to K&C Store | Food, fertilizers, crop care, seeds & farming techniques | Fast delivery across 25 provinces/cities 📞 087 515 222"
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
    const PRODUCT_PAIRS = [
  [
    "កូនមាន់ស្រុក",
    "Local chicken chick"
  ],
  [
    "មាន់កាត់បីសាស (ត្រូវបញ្ជាក់ខ្សែពូជពីអ្នកលក់)",
    "Three-way crossbred chicken (breed lines to be confirmed)"
  ],
  [
    "មេមាន់ស្រុកពូជពង",
    "Local laying hen"
  ],
  [
    "មាន់ឈ្មោលសម្រាប់បន្តពូជ",
    "Breeding rooster"
  ],
  [
    "មាន់ Leghorn",
    "Leghorn chicken"
  ],
  [
    "មាន់ Rhode Island Red",
    "Rhode Island Red chicken"
  ],
  [
    "មាន់ Plymouth Rock",
    "Plymouth Rock chicken"
  ],
  [
    "មាន់ Sussex",
    "Sussex chicken"
  ],
  [
    "មេទាពង",
    "Laying duck"
  ],
  [
    "ទា Muscovy",
    "Muscovy duck"
  ],
  [
    "ទា Pekin",
    "Pekin duck"
  ],
  [
    "ទា Khaki Campbell",
    "Khaki Campbell duck"
  ],
  [
    "ទា Indian Runner",
    "Indian Runner duck"
  ],
  [
    "ទា Rouen",
    "Rouen duck"
  ],
  [
    "ជ្រូកញីក្រមុំសម្រាប់បន្តពូជ",
    "Breeding gilt"
  ],
  [
    "កូនជ្រូកស្រុក",
    "Local piglet"
  ],
  [
    "ជ្រូក Duroc",
    "Duroc pig"
  ],
  [
    "ជ្រូក Landrace",
    "Landrace pig"
  ],
  [
    "ជ្រូក Large White",
    "Large White pig"
  ],
  [
    "ជ្រូក Berkshire",
    "Berkshire pig"
  ],
  [
    "មេគោស្រុក",
    "Local cow"
  ],
  [
    "កូនក្របីស្រុកផ្តាច់ដោះ",
    "Weaned local buffalo calf"
  ],
  [
    "គោ Brahman",
    "Brahman cattle"
  ],
  [
    "គោ Angus",
    "Angus cattle"
  ],
  [
    "គោ Holstein",
    "Holstein cattle"
  ],
  [
    "គោ Jersey",
    "Jersey cattle"
  ],
  [
    "ក្របី Murrah",
    "Murrah buffalo"
  ],
  [
    "ក្របី Nili-Ravi",
    "Nili-Ravi buffalo"
  ],
  [
    "មេពពែស្រុកសម្រាប់បន្តពូជ",
    "Local breeding doe"
  ],
  [
    "កូនពពែស្រុក",
    "Local goat kid"
  ],
  [
    "ពពែ Boer",
    "Boer goat"
  ],
  [
    "ពពែ Saanen",
    "Saanen goat"
  ],
  [
    "ពពែ Nubian",
    "Nubian goat"
  ],
  [
    "ចៀម Dorper",
    "Dorper sheep"
  ],
  [
    "ចៀម Katahdin",
    "Katahdin sheep"
  ],
  [
    "ក្រួចចិញ្ចឹម",
    "Domestic quail"
  ],
  [
    "ក្ងានចិញ្ចឹម",
    "Domestic goose"
  ],
  [
    "ទួរគីចិញ្ចឹម",
    "Domestic turkey"
  ],
  [
    "មាន់ Guinea fowl ចិញ្ចឹម",
    "Domestic guinea fowl"
  ],
  [
    "កូនទន្សាយចិញ្ចឹម",
    "Young domestic rabbit"
  ],
  [
    "ទន្សាយ New Zealand",
    "New Zealand rabbit"
  ],
  [
    "ទន្សាយ Rex",
    "Rex rabbit"
  ],
  [
    "មាន់ Orpington",
    "Orpington chicken"
  ],
  [
    "មាន់ Australorp",
    "Australorp chicken"
  ],
  [
    "មាន់ Wyandotte",
    "Wyandotte chicken"
  ],
  [
    "មាន់ Brahma",
    "Brahma chicken"
  ],
  [
    "មាន់ Cochin",
    "Cochin chicken"
  ],
  [
    "មាន់ Delaware",
    "Delaware chicken"
  ],
  [
    "មាន់ New Hampshire",
    "New Hampshire chicken"
  ],
  [
    "មាន់ Buckeye",
    "Buckeye chicken"
  ],
  [
    "មាន់ Barnevelder",
    "Barnevelder chicken"
  ],
  [
    "មាន់ Welsummer",
    "Welsummer chicken"
  ],
  [
    "មាន់ Marans",
    "Marans chicken"
  ],
  [
    "មាន់ Faverolles",
    "Faverolles chicken"
  ],
  [
    "ទា Aylesbury",
    "Aylesbury duck"
  ],
  [
    "ទា Cayuga",
    "Cayuga duck"
  ],
  [
    "ទា Welsh Harlequin",
    "Welsh Harlequin duck"
  ],
  [
    "ទា Silver Appleyard",
    "Silver Appleyard duck"
  ],
  [
    "ទា Buff",
    "Buff duck"
  ],
  [
    "ទា Blue Swedish",
    "Blue Swedish duck"
  ],
  [
    "ទា Saxony",
    "Saxony duck"
  ],
  [
    "ទា Ancona",
    "Ancona duck"
  ],
  [
    "ជ្រូក Hampshire",
    "Hampshire pig"
  ],
  [
    "ជ្រូក Pietrain",
    "Pietrain pig"
  ],
  [
    "ជ្រូក Tamworth",
    "Tamworth pig"
  ],
  [
    "ជ្រូក Gloucestershire Old Spots",
    "Gloucestershire Old Spots pig"
  ],
  [
    "ជ្រូក Chester White",
    "Chester White pig"
  ],
  [
    "ជ្រូក Poland China",
    "Poland China pig"
  ],
  [
    "ជ្រូក Hereford",
    "Hereford pig"
  ],
  [
    "ជ្រូក British Saddleback",
    "British Saddleback pig"
  ],
  [
    "គោ Hereford",
    "Hereford cattle"
  ],
  [
    "គោ Simmental",
    "Simmental cattle"
  ],
  [
    "គោ Charolais",
    "Charolais cattle"
  ],
  [
    "គោ Limousin",
    "Limousin cattle"
  ],
  [
    "គោ Brown Swiss",
    "Brown Swiss cattle"
  ],
  [
    "គោ Ayrshire",
    "Ayrshire cattle"
  ],
  [
    "គោ Shorthorn",
    "Shorthorn cattle"
  ],
  [
    "គោ Santa Gertrudis",
    "Santa Gertrudis cattle"
  ],
  [
    "គោ Brangus",
    "Brangus cattle"
  ],
  [
    "ក្របី Jaffarabadi",
    "Jaffarabadi buffalo"
  ],
  [
    "ក្របី Mehsana",
    "Mehsana buffalo"
  ],
  [
    "ក្របី Surti",
    "Surti buffalo"
  ],
  [
    "ពពែ Alpine",
    "Alpine goat"
  ],
  [
    "ពពែ Toggenburg",
    "Toggenburg goat"
  ],
  [
    "ពពែ LaMancha",
    "LaMancha goat"
  ],
  [
    "ពពែ Oberhasli",
    "Oberhasli goat"
  ],
  [
    "ពពែ Kiko",
    "Kiko goat"
  ],
  [
    "ពពែ Spanish",
    "Spanish goat"
  ],
  [
    "ចៀម Suffolk",
    "Suffolk sheep"
  ],
  [
    "ចៀម Dorset",
    "Dorset sheep"
  ],
  [
    "ចៀម Texel",
    "Texel sheep"
  ],
  [
    "ចៀម Merino",
    "Merino sheep"
  ],
  [
    "ចៀម Romney",
    "Romney sheep"
  ],
  [
    "ទួរគី Narragansett",
    "Narragansett turkey"
  ],
  [
    "ទួរគី Bourbon Red",
    "Bourbon Red turkey"
  ],
  [
    "ក្ងាន Toulouse",
    "Toulouse goose"
  ],
  [
    "ក្ងាន Embden",
    "Embden goose"
  ],
  [
    "ទន្សាយ Californian",
    "Californian rabbit"
  ],
  [
    "ទន្សាយ Flemish Giant",
    "Flemish Giant rabbit"
  ],
  [
    "ទន្សាយ American Chinchilla",
    "American Chinchilla rabbit"
  ],
  [
    "ជីកំប៉ុស្តពីស្លឹកឈើ",
    "Leaf compost"
  ],
  [
    "ជីដង្កូវដី",
    "Worm castings"
  ],
  [
    "ជីសរីរាង្គគ្រាប់",
    "Organic fertilizer pellets"
  ],
  [
    "ជីស្លឹកឈើពុក",
    "Leaf mold"
  ],
  [
    "ជីកំប៉ុស្តលាមកគោកែច្នៃ",
    "Composted cow manure"
  ],
  [
    "ជីកំប៉ុស្តលាមកមាន់កែច្នៃ",
    "Composted chicken manure"
  ],
  [
    "ជីកំប៉ុស្តលាមកពពែកែច្នៃ",
    "Composted goat manure"
  ],
  [
    "ជីសារាយសមុទ្រសម្រាប់ដំណាំ",
    "Seaweed fertilizer"
  ],
  [
    "ជីទឹកអ៊ីមុលស្យុងត្រីសម្រាប់ដំណាំ",
    "Fish emulsion fertilizer"
  ],
  [
    "សំបកឈើធ្វើជីកំប៉ុស្ត",
    "Composted bark"
  ],
  [
    "សរសៃដូងសម្រាប់លាយដីដាំ",
    "Coconut coir growing medium"
  ],
  [
    "ធ្យូងជីវៈសម្រាប់កែលម្អដី",
    "Horticultural biochar"
  ],
  [
    "អង្កាមកែច្នៃសម្រាប់លាយដីដាំ",
    "Processed rice hull growing medium"
  ],
  [
    "ដីលាយសរីរាង្គសម្រាប់ផើង",
    "Organic potting mix"
  ],
  [
    "កម្ទេចឈើសម្រាប់គ្របដី",
    "Wood chip mulch"
  ],
  [
    "កូនស្វាយ",
    "Mango seedling"
  ],
  [
    "កូនចេក",
    "Banana sucker"
  ],
  [
    "កូនល្ហុង",
    "Papaya seedling"
  ],
  [
    "កូនត្របែក",
    "Guava seedling"
  ],
  [
    "កូនខ្នុរ",
    "Jackfruit seedling"
  ],
  [
    "កូនក្រូចឆ្មារ",
    "Lime seedling"
  ],
  [
    "កូនក្រូចថ្លុង",
    "Pomelo seedling"
  ],
  [
    "កូនក្រូចពោធិ៍សាត់",
    "Pursat mandarin seedling"
  ],
  [
    "កូនដូង",
    "Coconut seedling"
  ],
  [
    "កូនល្មុត",
    "Sapodilla seedling"
  ],
  [
    "កូនមៀន",
    "Longan seedling"
  ],
  [
    "កូនសាវម៉ាវ",
    "Rambutan seedling"
  ],
  [
    "កូនទៀបបារាំង",
    "Soursop seedling"
  ],
  [
    "កូនស្ពឺ",
    "Starfruit seedling"
  ],
  [
    "កូនអម្ពិល",
    "Tamarind seedling"
  ],
  [
    "កូនស្វាយចន្ទី",
    "Cashew seedling"
  ],
  [
    "កូនផ្កាម្លិះ",
    "Jasmine plant"
  ],
  [
    "កូនផ្កាកុលាប",
    "Rose plant"
  ],
  [
    "កូនផ្កាអ័រគីដេ",
    "Orchid plant"
  ],
  [
    "កូនផ្កាច្បារ",
    "Hibiscus plant"
  ],
  [
    "កូនផ្កាក្រដាស",
    "Bougainvillea plant"
  ],
  [
    "កូនផ្កា Gardenia (Gardenia jasminoides)",
    "Gardenia plant (Gardenia jasminoides)"
  ],
  [
    "កូនផ្កាស្បៃរឿង",
    "Marigold plant"
  ],
  [
    "កូនផ្កាឈូករ័ត្ន",
    "Sunflower plant"
  ],
  [
    "កូនផ្កាហ្ស៊ីនីយ៉ា",
    "Zinnia plant"
  ],
  [
    "កូនផ្កាគ្រីសាន់ធីម",
    "Chrysanthemum plant"
  ],
  [
    "កូនផ្កាពេទុយនីយ៉ា",
    "Petunia plant"
  ],
  [
    "កូនផ្កាទៀន",
    "Balsam plant"
  ],
  [
    "កូនផ្កាជឺបេរ៉ា (Gerbera daisy)",
    "Gerbera daisy plant"
  ],
  [
    "កូនផ្កាលម្អ Canna",
    "Canna ornamental plant"
  ],
  [
    "កូនទុរេន",
    "Durian seedling"
  ],
  [
    "កូនមង្ឃុត",
    "Mangosteen seedling"
  ],
  [
    "កូនប័រ",
    "Avocado seedling"
  ],
  [
    "កូនក្រូចផ្អែម (Sweet orange)",
    "Sweet orange seedling"
  ],
  [
    "កូនក្រូចកាឡាម៉ាន់ស៊ី (Calamansi)",
    "Calamansi seedling"
  ],
  [
    "កូនគូលែន",
    "Lychee seedling"
  ],
  [
    "កូនពុទ្រា",
    "Jujube seedling"
  ],
  [
    "កូនទៀបស្រុក (Sugar apple)",
    "Sugar apple seedling"
  ],
  [
    "កូនស្រកានាគ",
    "Dragon fruit plant"
  ],
  [
    "កូនម្នាស់",
    "Pineapple plant"
  ],
  [
    "កូនស្ត្របឺរី",
    "Strawberry plant"
  ],
  [
    "កូនផាសិន (Passion fruit)",
    "Passion fruit plant"
  ],
  [
    "កូនមន (Mulberry)",
    "Mulberry seedling"
  ],
  [
    "កូនជម្ពូ (Wax apple)",
    "Wax apple seedling"
  ],
  [
    "កូនទទឹម",
    "Pomegranate seedling"
  ],
  [
    "កូនទំពាំងបាយជូរ",
    "Grape plant"
  ],
  [
    "កូនល្វាហូបផ្លែ (Common fig)",
    "Common fig seedling"
  ],
  [
    "កូនម្កាក់",
    "Ambarella seedling"
  ],
  [
    "កូនត្រឡឹងទឹង (Bilimbi)",
    "Bilimbi seedling"
  ],
  [
    "កូនផ្លែសាឡាក់ (Snake fruit)",
    "Snake fruit seedling"
  ],
  [
    "គ្រាប់ពូជល្ពៅ",
    "Pumpkin seeds"
  ],
  [
    "គ្រាប់ពូជត្រសក់",
    "Cucumber seeds"
  ],
  [
    "គ្រាប់ពូជឪឡឹក",
    "Watermelon seeds"
  ],
  [
    "គ្រាប់ពូជត្រសក់ស្រូវ (Muskmelon)",
    "Muskmelon seeds"
  ],
  [
    "កូនត្រឡាចត្រៀមដាំ",
    "Wax gourd transplant"
  ],
  [
    "កូនឃ្លោកត្រៀមដាំ",
    "Bottle gourd transplant"
  ],
  [
    "កូនម្រះត្រៀមដាំ",
    "Bitter melon transplant"
  ],
  [
    "គ្រាប់ពូជននោង (Ridged gourd)",
    "Ridged gourd seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកកួរ",
    "Yardlong bean seeds"
  ],
  [
    "គ្រាប់ពូជពោតបារាំង (Okra)",
    "Okra seeds"
  ],
  [
    "កូនត្រប់វែង (Eggplant)",
    "Long eggplant seedling"
  ],
  [
    "កូនប៉េងប៉ោះ",
    "Tomato seedling"
  ],
  [
    "កូនម្ទេស (Chili pepper)",
    "Chili pepper seedling"
  ],
  [
    "កូនម្ទេសប្លោក (Bell pepper)",
    "Bell pepper seedling"
  ],
  [
    "កូនស្ពៃតឿ (Pak choi)",
    "Pak choi seedling"
  ],
  [
    "កូនស្ពៃក្ដោប",
    "Cabbage seedling"
  ],
  [
    "កូនខាត់ណា (Gai lan)",
    "Chinese broccoli (gai lan) seedling"
  ],
  [
    "កូនប្រូខូលី (Broccoli)",
    "Broccoli seedling"
  ],
  [
    "កូនផ្កាខាត់ណាស (Cauliflower)",
    "Cauliflower seedling"
  ],
  [
    "កូនសាឡាត់ (Leaf lettuce)",
    "Leaf lettuce seedling"
  ],
  [
    "កូនសែលឡឺរីត្រៀមដាំ",
    "Celery transplant"
  ],
  [
    "គ្រាប់ពូជឆៃថាវស (Daikon)",
    "White daikon radish seeds"
  ],
  [
    "ដើមត្រកួនសម្រាប់ដាំបន្ត",
    "Water spinach cuttings"
  ],
  [
    "គ្រាប់ពូជផ្ទី (Edible amaranth)",
    "Edible amaranth seeds"
  ],
  [
    "គ្រាប់ពូជពោតផ្អែម",
    "Sweet corn seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកបាយ",
    "Mung bean seeds"
  ],
  [
    "កូនជីរនាងវងត្រៀមដាំ",
    "Thai basil cuttings for planting"
  ],
  [
    "គ្រាប់ពូជល្ង",
    "Sesame seeds"
  ],
  [
    "គុម្ពខ្ទឹមស្លឹកឆាយវ៍សម្រាប់ដាំ",
    "Chives clump for planting"
  ],
  [
    "កំណាត់វល្លិដំឡូងជ្វា",
    "Sweet potato vine cuttings"
  ],
  [
    "មើមរមៀតពូជ",
    "Turmeric planting rhizome"
  ],
  [
    "មើមខ្ញីពូជ",
    "Ginger planting rhizome"
  ],
  [
    "មើមរំដេងពូជ",
    "Galangal planting rhizome"
  ],
  [
    "កូនស្លឹកគ្រៃ",
    "Lemongrass seedling"
  ],
  [
    "គ្រាប់ពូជជីវ៉ាន់ស៊ុយ (Coriander)",
    "Coriander seeds"
  ],
  [
    "កូនជីរនាងវង (Thai basil)",
    "Thai basil seedling"
  ],
  [
    "កូនម្រះព្រៅ (Holy basil)",
    "Holy basil seedling"
  ],
  [
    "កូនជីរអង្កាម (Mint)",
    "Mint seedling"
  ],
  [
    "កូនស្លឹកតើយ",
    "Pandan seedling"
  ],
  [
    "កូនគូឆាយ (Garlic chives)",
    "Garlic chive seedling"
  ],
  [
    "កូនខ្ទឹមស្លឹក (Green onion)",
    "Green onion seedling"
  ],
  [
    "កូនម្រេច",
    "Black pepper seedling"
  ],
  [
    "កូនកៅស៊ូ (Hevea brasiliensis)",
    "Rubber tree seedling (Hevea brasiliensis)"
  ],
  [
    "កូនកាកាវ (Cacao)",
    "Cacao seedling"
  ],
  [
    "កូនកាហ្វេ (Coffee)",
    "Coffee seedling"
  ],
  [
    "កូនអំពៅ (Sugarcane)",
    "Sugarcane plant"
  ],
  [
    "កូនផ្កាឈូក (Lotus)",
    "Lotus plant"
  ],
  [
    "កូនផ្កាព្រលិត (Water lily)",
    "Water lily plant"
  ],
  [
    "កូនផ្កាកូស្មូស (Cosmos)",
    "Cosmos plant"
  ],
  [
    "កូនផ្កាផ្កាយប្រាំ (Pentas)",
    "Pentas plant"
  ],
  [
    "គ្រាប់ពូជសាឡាត់បៃតង",
    "Green lettuce seeds"
  ],
  [
    "គ្រាប់ពូជសាឡាត់ក្រហម",
    "Red lettuce seeds"
  ],
  [
    "គ្រាប់ពូជសាឡាត់រ៉ូម៉ែន",
    "Romaine lettuce seeds"
  ],
  [
    "គ្រាប់ពូជត្រកួន",
    "Water spinach seeds"
  ],
  [
    "គ្រាប់ពូជផ្ទីបៃតង",
    "Green amaranth seeds"
  ],
  [
    "គ្រាប់ពូជផ្ទីក្រហម",
    "Red amaranth seeds"
  ],
  [
    "គ្រាប់ពូជស្ពៃតឿ",
    "Bok choy seeds"
  ],
  [
    "គ្រាប់ពូជស្ពៃចង្កឹះ",
    "Choy sum seeds"
  ],
  [
    "គ្រាប់ពូជស្ពៃខៀវ",
    "Mustard green seeds"
  ],
  [
    "គ្រាប់ពូជស្ពៃបូកគោ",
    "Napa cabbage seeds"
  ],
  [
    "គ្រាប់ពូជស្ពៃក្តោបបៃតង",
    "Green cabbage seeds"
  ],
  [
    "គ្រាប់ពូជស្ពៃក្តោបស្វាយ",
    "Purple cabbage seeds"
  ],
  [
    "គ្រាប់ពូជខាត់ណាស្លឹក",
    "Kale seeds"
  ],
  [
    "គ្រាប់ពូជខាត់ណាចិន",
    "Chinese kale seeds"
  ],
  [
    "គ្រាប់ពូជស្វីសឆាដ",
    "Swiss chard seeds"
  ],
  [
    "គ្រាប់ពូជស្ពីណាច",
    "Spinach seeds"
  ],
  [
    "គ្រាប់ពូជម្រុំ",
    "Moringa seeds"
  ],
  [
    "គ្រាប់ពូជពោតបារាំង",
    "Okra seeds"
  ],
  [
    "គ្រាប់ពូជត្រប់វែងស្វាយ",
    "Long purple eggplant seeds"
  ],
  [
    "គ្រាប់ពូជត្រប់មូលបៃតង",
    "Round green eggplant seeds"
  ],
  [
    "គ្រាប់ពូជម្រះ",
    "Bitter melon seeds"
  ],
  [
    "គ្រាប់ពូជននោង",
    "Ridged gourd (luffa) seeds"
  ],
  [
    "គ្រាប់ពូជត្រឡាច",
    "Wax gourd seeds"
  ],
  [
    "គ្រាប់ពូជឃ្លោក",
    "Bottle gourd seeds"
  ],
  [
    "គ្រាប់ពូជហ្ស៊ូគីនីមូល",
    "Round zucchini seeds"
  ],
  [
    "គ្រាប់ពូជល្ពៅបារាំង",
    "Winter squash seeds"
  ],
  [
    "គ្រាប់ពូជម្ទេសប្លោក",
    "Bell pepper seeds"
  ],
  [
    "គ្រាប់ពូជផ្កាខាត់ណាបៃតង",
    "Broccoli seeds"
  ],
  [
    "គ្រាប់ពូជផ្កាខាត់ណាស",
    "Cauliflower seeds"
  ],
  [
    "គ្រាប់ពូជឆៃថាវស",
    "White radish seeds"
  ],
  [
    "គ្រាប់ពូជឆៃថាវក្រហម",
    "Red radish seeds"
  ],
  [
    "គ្រាប់ពូជការ៉ុត",
    "Carrot seeds"
  ],
  [
    "គ្រាប់ពូជប៊ីត",
    "Beetroot seeds"
  ],
  [
    "គ្រាប់ពូជធើនីប",
    "Turnip seeds"
  ],
  [
    "គ្រាប់ពូជខ្ទឹមស្លឹក",
    "Scallion seeds"
  ],
  [
    "គ្រាប់ពូជខ្ទឹមបារាំងក្រហម",
    "Red onion seeds"
  ],
  [
    "គ្រាប់ពូជខ្ទឹមលីក",
    "Leek seeds"
  ],
  [
    "គ្រាប់ពូជសែលឡឺរី",
    "Celery seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកកួរវែង",
    "Yardlong bean seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកបារាំង",
    "Green bean seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកសៀង",
    "Soybean seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកដី",
    "Peanut seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកខ្មៅ",
    "Black bean seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកក្រហម",
    "Large red kidney bean seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកស",
    "White bean seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកព្រាប",
    "Pigeon pea seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកពារាំង",
    "Pea seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកជ្រុង",
    "Lablab bean seeds"
  ],
  [
    "គ្រាប់ពូជសណ្ដែកពពាយ",
    "Winged bean seeds"
  ],
  [
    "គ្រាប់ពូជល្ងស",
    "White sesame seeds"
  ],
  [
    "គ្រាប់ពូជល្ងខ្មៅ",
    "Black sesame seeds"
  ],
  [
    "គ្រាប់ពូជស័រហ្គុំ",
    "Sorghum seeds"
  ],
  [
    "គ្រាប់ពូជមីលេត",
    "Millet seeds"
  ],
  [
    "គ្រាប់ពូជស្គួយ",
    "Job's tears seeds"
  ],
  [
    "គ្រាប់ពូជជីរនាងវង",
    "Thai basil seeds"
  ],
  [
    "គ្រាប់ពូជម្រះព្រៅ",
    "Holy basil seeds"
  ],
  [
    "គ្រាប់ពូជជីរវ៉ាន់ស៊ុយ",
    "Coriander seeds"
  ],
  [
    "គ្រាប់ពូជ Dill (Anethum graveolens)",
    "Dill seeds (Anethum graveolens)"
  ],
  [
    "គ្រាប់ពូជហ្វេនែល",
    "Fennel seeds"
  ],
  [
    "គ្រាប់ពូជប៉ាស្លី",
    "Parsley seeds"
  ],
  [
    "ប៉ែលជីកដី",
    "Digging spade"
  ],
  [
    "ប៉ែលដៃតូចសម្រាប់ដាំកូនដំណាំ",
    "Hand trowel for transplanting"
  ],
  [
    "ចបកាប់ដី",
    "Garden hoe"
  ],
  [
    "ដង្កាប់ដកស្មៅដោយដៃ",
    "Hand weeder"
  ],
  [
    "រនាស់ប្រមូលស្លឹកឈើ",
    "Leaf rake"
  ],
  [
    "រនាស់ដែកសម្រាប់ពង្រាបដី",
    "Steel leveling rake"
  ],
  [
    "សមដៃសម្រាប់បំបែកដីក្នុងផើង",
    "Hand garden fork"
  ],
  [
    "សមដៃវែងសម្រាប់បង្វិលកំប៉ុស្ត",
    "Long-handled compost fork"
  ],
  [
    "រទេះរុញដឹកដីមួយកង់",
    "Single-wheel wheelbarrow"
  ],
  [
    "ស្រោមដៃធ្វើសួន",
    "Gardening gloves"
  ],
  [
    "ឧបករណ៍ដៃចោះរន្ធដាំគ្រាប់",
    "Hand seed dibber"
  ],
  [
    "ប្រដាប់រោយគ្រាប់ពូជដោយដៃ",
    "Hand seed dispenser"
  ],
  [
    "សំណាញ់រែងដី",
    "Soil sieve"
  ],
  [
    "ស្លាបព្រាដងដីសម្រាប់ច្រកផើង",
    "Potting soil scoop"
  ],
  [
    "ប្រដាប់បង្ហាប់ដីដោយដៃ",
    "Hand soil tamper"
  ],
  [
    "ប្រដាប់ចោះរន្ធដាំមើមផ្កាដោយដៃ",
    "Hand bulb planter"
  ],
  [
    "កម្រាលដាក់ដីពេលប្ដូរផើង",
    "Repotting mat"
  ],
  [
    "បន្ទះទ្រជង្គង់ពេលធ្វើសួន",
    "Garden kneeling pad"
  ],
  [
    "ខ្សែទន់ចងដើមដំណាំ",
    "Soft plant ties"
  ],
  [
    "បង្គោលឫស្សីទ្រដើមដំណាំ",
    "Bamboo plant stakes"
  ],
  [
    "ស្លាកសម្គាល់កូនដំណាំ",
    "Seedling labels"
  ],
  [
    "កន្ត្រកសម្រាប់ប្រមូលផល",
    "Harvest basket"
  ],
  [
    "ថាសបណ្ដុះកូនដំណាំច្រើនរន្ធ",
    "Multi-cell seedling tray"
  ],
  [
    "ធុងស្រោចទឹកមានក្បាលផ្កាឈូក",
    "Watering can with rose head"
  ],
  [
    "ដងបាញ់ទឹកវែងសម្រាប់ស្រោចផើង",
    "Long watering wand"
  ],
  [
    "ទុយោស្រោចទឹកសួន",
    "Garden hose"
  ],
  [
    "រង្វង់រមូរទុយោទឹក",
    "Hose reel"
  ],
  [
    "បង្គោលនាំទុយោទឹកកុំឱ្យប៉ះដំណាំ",
    "Hose guide stake"
  ],
  [
    "ក្បាលបំបែកទឹកពីក្បាលរ៉ូប៊ីណេទៅទុយោពីរ",
    "Two-way tap hose splitter"
  ],
  [
    "ក្បាលបាញ់ទឹកកាន់ដៃ",
    "Handheld spray nozzle"
  ],
  [
    "ក្បាលតំណដោះដាក់រហ័សសម្រាប់ទុយោ",
    "Quick-connect hose fitting"
  ],
  [
    "តំណជួសជុលទុយោដែលកាត់ដាច់",
    "Hose repair joiner"
  ],
  [
    "បំពង់ស្រោចទឹកតំណក់មានរន្ធស្រាប់",
    "Perforated drip irrigation line"
  ],
  [
    "ក្បាលបញ្ចេញទឹកតំណក់សម្រាប់ដំណាំមួយដើម",
    "Individual plant drip emitter"
  ],
  [
    "ទុយោខ្នាតតូចនាំទឹកទៅក្បាលតំណក់",
    "Drip micro-tube"
  ],
  [
    "ជើងទ្រក្បាលតំណក់ជាប់នឹងដី",
    "Ground drip emitter stake"
  ],
  [
    "គម្របបិទចុងបំពង់ស្រោចស្រព",
    "Irrigation pipe end cap"
  ],
  [
    "តំណរាងអក្សរ T សម្រាប់បែងចែកបំពង់ទឹក",
    "T-shaped pipe connector"
  ],
  [
    "តំណកែងសម្រាប់បំពង់ទឹក",
    "Pipe elbow fitting"
  ],
  [
    "វ៉ាល់បិទបើកទឹកតាមខ្សែស្រោចស្រព",
    "Drip shutoff valve"
  ],
  [
    "តម្រងសំណាញ់សម្រាប់ប្រព័ន្ធស្រោចតំណក់",
    "Mesh drip irrigation filter"
  ],
  [
    "ឧបករណ៍រក្សាសម្ពាធទឹកសម្រាប់ប្រព័ន្ធស្រោចតំណក់",
    "Drip pressure regulator"
  ],
  [
    "បំពង់វាស់បរិមាណទឹកភ្លៀង",
    "Rain gauge"
  ],
  [
    "ក្បាលបាញ់ទឹករំកិលទៅមកសម្រាប់សួន",
    "Oscillating garden sprinkler"
  ],
  [
    "ធុងស្តុកទឹកភ្លៀងមានគម្រប",
    "Covered rainwater barrel"
  ],
  [
    "វ៉ាល់អណ្ដែតបិទទឹកពេលធុងពេញ",
    "Float shutoff valve"
  ],
  [
    "ធុងចំណីមាន់បែបព្យួរ",
    "Hanging chicken feeder"
  ],
  [
    "កែវផ្ដល់ទឹកមាន់បំពេញដោយស្វ័យទំនាញ",
    "Gravity chicken drinker"
  ],
  [
    "ថាសរាបដាក់ចំណីកូនមាន់",
    "Flat chick feed tray"
  ],
  [
    "រានដាក់ស្មៅស្ងួតឱ្យពពែស៊ី",
    "Goat hay rack"
  ],
  [
    "អាងទឹកផឹកសម្រាប់គោ",
    "Cattle drinking trough"
  ],
  [
    "ស្នូកចំណីសម្រាប់ជ្រូក",
    "Pig feed trough"
  ],
  [
    "ដបទឹកផឹកសម្រាប់ទ្រុងទន្សាយ",
    "Rabbit drinking bottle"
  ],
  [
    "ដួងសម្រាប់ដួសចំណីសត្វ",
    "Animal feed scoop"
  ],
  [
    "ធុងបិទជិតសម្រាប់ទុកចំណីសត្វ",
    "Sealed animal feed bin"
  ],
  [
    "ជញ្ជីងចានថ្លឹងចំណីសត្វ",
    "Feed pan scale"
  ],
  [
    "កន្ត្រកលួសសម្រាប់ប្រមូលស៊ុតមាន់",
    "Wire egg collection basket"
  ],
  [
    "ថាសមានរន្ធសម្រាប់ដាក់ស៊ុត",
    "Perforated egg tray"
  ],
  [
    "ប្រអប់សំបុកឱ្យមេមាន់ពង",
    "Hen nesting box"
  ],
  [
    "ទ្រនំសម្រាប់មាន់",
    "Chicken perch"
  ],
  [
    "របាំងរង្វង់សម្រាប់តំបន់ចិញ្ចឹមកូនមាន់",
    "Chick brooder guard ring"
  ],
  [
    "ប្រអប់ដឹកសត្វតូចមានរន្ធខ្យល់",
    "Ventilated small animal carrier"
  ],
  [
    "កម្រាលកៅស៊ូសម្រាប់ក្រោលសត្វ",
    "Rubber livestock stall mat"
  ],
  [
    "សមប្រមូលកម្រាលចំបើងក្នុងក្រោល",
    "Bedding pitchfork"
  ],
  [
    "ច្រាសដុសរោមសត្វចិញ្ចឹម",
    "Livestock grooming brush"
  ],
  [
    "សិតរោមសម្រាប់ឆ្មា",
    "Cat grooming comb"
  ],
  [
    "ប្រដាប់ចូកសម្អាតលាមកក្នុងទ្រុង",
    "Kennel waste scoop"
  ],
  [
    "ច្រាសដុសសម្អាតអាងទឹកសត្វ",
    "Animal trough scrub brush"
  ],
  [
    "ឧបករណ៍វាស់ pH ទឹកឌីជីថល",
    "Digital water pH meter"
  ],
  [
    "ស្ទីគ័រស្អិតពណ៌លឿងចាប់សត្វល្អិត",
    "Yellow sticky insect trap"
  ],
  [
    "អេប៉ុងដាំបន្លែលើទឹក",
    "Hydroponic growing sponge"
  ],
  [
    "ទុយោស្រោចទឹកសួន 15 ម៉ែត្រ",
    "15 m garden hose"
  ],
  [
    "ជីសារាយសមុទ្រសម្រាប់ដំណាំ 500 mL",
    "Seaweed fertilizer, 500 mL"
  ],
  [
    "ជីទឹកអ៊ីមុលស្យុងត្រីសម្រាប់ដំណាំ 500 mL",
    "Fish emulsion fertilizer, 500 mL"
  ],
  [
    "កូនគោ Brahman",
    "Brahman calf"
  ],
  [
    "កូនក្របី",
    "Buffalo calf"
  ],
  [
    "កូនគោពូជសាច់",
    "Beef cattle calf"
  ],
  [
    "កូនមាន់ពូជសាច់",
    "Broiler chick"
  ],
  [
    "កូនទាកាប៉ាពូជសាច់",
    "Muscovy duckling (meat breed)"
  ],
  [
    "កូនពពែពូជសាច់",
    "Meat goat kid"
  ],
  [
    "កូនជ្រូកពូជសាច់",
    "Meat piglet"
  ],
  [
    "កូនបង្កងទឹកសាប",
    "Freshwater prawn juvenile"
  ],
  [
    "កូនបង្គាពូជ",
    "Shrimp seed stock"
  ],
  [
    "គ្រាប់ពូជប៉េងប៉ោះ",
    "Tomato seeds"
  ],
  [
    "ជីអ៊ុយរ៉េ Urea 46-0-0 គុណភាពខ្ពស់",
    "High-quality urea fertilizer 46-0-0"
  ],
  [
    "ជីធម្មជាតិកំប៉ុស្តជីវសរីរាង្គ Organic Compost",
    "Organic compost fertilizer"
  ],
  [
    "ជី NPK 15-15-15 ផ្កាយបី",
    "Three Stars NPK fertilizer 15-15-15"
  ],
  [
    "ជីទឹកបំប៉នឫស និងស្លឹក Bio-Roots Gold",
    "Bio-Roots Gold liquid root and foliar nutrient"
  ],
  [
    "កូនមាន់ស្រែបង្កាត់ពូជ អាយុ ២១ ថ្ងៃ (ចាក់វ៉ាក់សាំងរួច)",
    "Crossbred local chicks, 21 days old (vaccinated)"
  ],
  [
    "កូនទាកាប៉ាពូជធំធាត់លឿន (អាយុ ១៥ ថ្ងៃ)",
    "Fast-growing Muscovy ducklings (15 days old)"
  ],
  [
    "ពូជជ្រូកកាត់សាច់ Duroc-Cambodia (ទម្ងន់ ១០-១២ គីឡូ)",
    "Duroc-Cambodia meat crossbred pig (10–12 kg)"
  ],
  [
    "ថ្នាំកម្ចាត់ដង្កូវ និងទ្រីបជីវសាស្ត្រ Bio-Neem Extra",
    "Bio-Neem Extra biological insecticide for caterpillars and thrips"
  ],
  [
    "ថ្នាំការពារ និងព្យាបាលផ្សិតដំណាំ Mancozeb 80% WP",
    "Mancozeb 80% WP crop fungicide"
  ],
  [
    "ថ្នាំកម្ចាត់ខ្យងស៊ីសំណាបស្រូវ Snail-Kill 70WP",
    "Snail-Kill 70WP rice seedling snail control"
  ],
  [
    "គ្រាប់ពូជស្រូវផ្ការំដួលសុទ្ធ Phka Rumduol Seed",
    "Pure Phka Rumduol rice seed"
  ],
  [
    "គ្រាប់ពូជពោតដំណើបផ្អែម F1 Sweet Corn",
    "F1 sweet waxy corn seeds"
  ],
  [
    "គ្រាប់ពូជម្ទេសដៃនាង និងម្ទេសអាចម៍សត្វ F1",
    "F1 finger chili and bird's-eye chili seeds"
  ],
  [
    "ម៉ាស៊ីនបូមទឹកប្រភេទ 12W",
    "12 W water pump"
  ],
  [
    "ភីហ្សា Margherita",
    "Margherita Pizza"
  ],
  [
    "ប៊ឺហ្គឺឈីសពីរជាន់",
    "Double Cheese Burger"
  ],
  [
    "បាយឆាគ្រឿងសមុទ្រ",
    "Seafood Fried Rice"
  ],
  [
    "កូកាកូឡា",
    "Coca Cola"
  ],
  [
    "ភីហ្សាមាន់ BBQ",
    "BBQ Chicken Pizza"
  ],
  [
    "ប៊ឺហ្គឺត្រី",
    "Fish Burger"
  ],
  [
    "បាយឡុកឡាក់សាច់គោ",
    "Beef Lok Lak Rice"
  ],
  [
    "ទឹកក្រឡុកស្វាយ",
    "Mango Smoothie"
  ],
  [
    "ភីហ្សាបន្លែ",
    "Vegetable Pizza"
  ],
  [
    "ប៊ឺហ្គឺមាន់ហឹរ",
    "Spicy Chicken Burger"
  ],
  [
    "ផាត់ថៃ",
    "Pad Thai"
  ],
  [
    "ប៊ឺហ្គឺសាច់គោបែបបុរាណ",
    "Classic Beef Burger"
  ],
  [
    "តែទឹកដោះគោ",
    "Milk Tea"
  ],
  [
    "ភីហ្សាសាច់ចម្រុះ",
    "Meat Lovers Pizza"
  ],
  [
    "ប៊ឺហ្គឺបេកុន",
    "Bacon Burger"
  ],
  [
    "បាយមាន់តេរីយ៉ាគី",
    "Teriyaki Chicken Bowl"
  ],
  [
    "ទឹករ៉ែ",
    "Mineral Water"
  ],
  [
    "ភីហ្សាផ្សិត",
    "Mushroom Pizza"
  ],
  [
    "ប៊ឺហ្គឺបន្លែ",
    "Veggie Burger"
  ],
  [
    "មីតុងយ៉ាំ",
    "Tom Yum Noodle"
  ],
  [
    "សូដាផាសិន",
    "Passion Soda"
  ],
  [
    "ភីហ្សាឈីសបួនមុខ",
    "Four Cheese Pizza"
  ],
  [
    "មីសាច់គោហឹរ",
    "Spicy Beef Noodle"
  ],
  [
    "ទឹកក្រឡុកប័រ",
    "Avocado Shake"
  ],
  [
    "ទឹកក្រូចច្របាច់ស្រស់",
    "Fresh Orange Juice"
  ],
  [
    "ភីហ្សា Pepperoni",
    "Pepperoni Pizza"
  ],
  [
    "ប៊ឺហ្គឺមាន់",
    "Chicken Burger"
  ],
  [
    "បាយមាន់",
    "Chicken Rice Bowl"
  ],
  [
    "តែក្រូចឆ្មារត្រជាក់",
    "Iced Lemon Tea"
  ],
  [
    "ភីហ្សាហាវ៉ៃ",
    "Hawaiian Pizza"
  ]
];
    PAIRS.push(...[["ប្រូម៉ូសិនអាហារឆ្ងាញ់ៗ ដឹកជូនដល់កន្លែង","Delicious food promotions, delivered to your door"],["កម្ម៉ង់ម្ហូប និងភេសជ្ជៈស្រស់ៗ ក្តៅៗ ដឹកជញ្ជូនរហ័សទាន់ចិត្ត","Order fresh food and drinks with fast, reliable delivery"],["កម្ម៉ង់ឥឡូវនេះ","Order now"],["K&C Store - ដៃគូកសិករខ្មែរ (ពូជ & ជីគុណភាពខ្ពស់)","K&C Store - Cambodian farmers' partner (quality seeds & fertilizers)"],["ផ្គត់ផ្គង់ជី ថ្នាំ ពូជដំណាំ និងពូជសត្វស្តង់ដារ រួមជាមួយមេរៀនកសិកម្ម","Quality fertilizers, crop care, seeds and livestock, plus farming lessons"],["មើលបច្ចេកទេស","View techniques"],["រូបយោង","Reference photo"],["រូបគំនូរយោង","Reference illustration"],["មិនមែនរូបទំនិញពិត","Not an actual product photo"]]);
    PAIRS.push(...[["ចំនួនទំនិញ","Items"],["តម្លៃទំនិញ","Subtotal"],["ដឹកដល់ទីតាំង","To your address"],["ប្រើ GPS","Use GPS"],["ជ្រើសទីតាំងដោយខ្លួនឯង","Choose location manually"],["លេខកូដបញ្ចុះតម្លៃ","Promo code / coupon"],["សរុបត្រូវបង់","Amount due"],["ខណ្ឌ/ស្រុក ឃុំ/សង្កាត់ ផ្លូវ លេខផ្ទះ ឬទីសម្គាល់","District, commune, street, house or landmark"],["បានកំណត់ទីតាំងដឹកជញ្ជូន","Delivery location set"],["ចុច icon map ដើម្បីកំណត់ទីតាំង user សម្រាប់អ្នកដឹក។","Use GPS to set your delivery location."],["បង់នៅហាង","Pay at store"],["បង់នៅតុ ឬបញ្ជរពេលហូបផ្ទាល់","Pay at your table or counter"],["បង់ពេលមកយក","Pay on pickup"],["បង់នៅហាងពេលមកយកម្ហូប","Pay at the store on pickup"],["កំណត់ទីតាំងបច្ចុប្បន្ន","Use current location"]]);
    const tidy = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
    PAIRS.push(...[["ទិញទំនិញកាន់តែងាយស្រួលជាមួយ K&C Store","Shop smarter with K&C Store"],["ចូលគណនីដើម្បីទិញទំនិញ គ្រប់គ្រងការបញ្ជាទិញ និងមើលវិក្កយបត្រនៅកន្លែងតែមួយ។","Sign in to shop, manage your orders and view your invoices in one place."],["ស្វែងរកទំនិញ","Explore products"],["តាមដានការបញ្ជាទិញ","Track your orders"],["មើលវិក្កយបត្ររបស់អ្នក","View your invoices"],["ឬ","or"],["មិនទាន់មានគណនី?","Don't have an account?"],["មានគណនីរួចហើយ?","Already have an account?"],["បង្កើតគណនី K&C Store របស់អ្នក។","Create your K&C Store account."],["ឈ្មោះពេញ","Full Name"],["លេខទូរសព្ទ","Phone"],["លេខកូដណែនាំ","Referral Code"],["មិនចាំបាច់","Optional"],["បង្កើតគណនី","Create Account"],["ផ្ទៀងផ្ទាត់ Gmail","Verify Gmail"],["លេខកូដ OTP","OTP Code"],["ប្រើអ៊ីមែលផ្សេង","Use another email"],["ភ្លេចពាក្យសម្ងាត់","Forgot Password"],["បញ្ចូល Gmail របស់អ្នក ដើម្បីទទួលលេខកូដ OTP ៦ ខ្ទង់។","Enter your Gmail. We will send a 6-digit OTP code."],["ផ្ញើ OTP","Send OTP"],["ចាំពាក្យសម្ងាត់ហើយ?","Remembered your password?"],["កំណត់ពាក្យសម្ងាត់ថ្មី","Reset Password"],["ពាក្យសម្ងាត់ថ្មី","New Password"],["បញ្ជាក់ពាក្យសម្ងាត់ថ្មី","Confirm New Password"],["រក្សាទុកពាក្យសម្ងាត់ថ្មី","Save New Password"],["ចង់ចូលគណនីវិញ?","Want to login instead?"],["យើងបានផ្ញើលេខកូដ ៦ ខ្ទង់ទៅ","We sent a 6-digit code to"],["បញ្ចូលលេខកូដដើម្បីបញ្ជាក់ និងបង្កើតគណនីរបស់អ្នក។",". Enter it to confirm and create your account."],["Gmail របស់អ្នក","your Gmail"],["បញ្ចូល OTP ពី","Enter the OTP from"],[", រួចបង្កើតពាក្យសម្ងាត់ថ្មី។",", then create a new password."],["ទំនាក់ទំនង","Contact us"]]);
    const toEnglish = new Map(), toKhmer = new Map();
    for (const [km, en] of PAIRS) {
        toEnglish.set(tidy(km), en);
        if (!toKhmer.has(tidy(en))) toKhmer.set(tidy(en), km);
    }
    const productToEnglish = new Map(), productToKhmer = new Map();
    for (const [km, en] of PRODUCT_PAIRS) {
        productToEnglish.set(tidy(km), en);
        if (!productToKhmer.has(tidy(en))) productToKhmer.set(tidy(en), km);
    }
    function productName(value, lang) {
        const original = String(value ?? "");
        return (lang === "en" ? productToEnglish : productToKhmer).get(tidy(original)) ?? original;
    }
    const unitPairs = {"គ្រឿង":"units","ក្បាល":"heads","ដើម":"plants","កញ្ចប់":"packs","ដុំ":"pieces","គីឡូ":"kg","ដប":"bottles","ថង់":"bags","ម៉ែត្រ":"m","ចាន":"plates","កែវ":"cups","ប្រអប់":"boxes","បាវ":"sacks","លីត្រ":"liters","animal":"heads","plant":"plants","item":"items","pack":"packs","meter":"m","bottle":"bottles","set":"sets"};
    const unitReverse = {"units":"គ្រឿង","heads":"ក្បាល","plants":"ដើម","packs":"កញ្ចប់","pieces":"ដុំ","kg":"គីឡូ","bottles":"ដប","bags":"ថង់","m":"ម៉ែត្រ","plates":"ចាន","cups":"កែវ","boxes":"ប្រអប់","sacks":"បាវ","liters":"លីត្រ","sets":"ឈុត","animal":"ក្បាល","plant":"ដើម","item":"គ្រឿង","pack":"កញ្ចប់","meter":"ម៉ែត្រ","bottle":"ដប","set":"ឈុត"};
    function translateText(value, lang) {
        const raw = String(value ?? "");
        const key = tidy(raw);
        if (!key) return raw;
        let result = (lang === "en" ? productToEnglish : productToKhmer).get(key) ?? (lang === "en" ? toEnglish : toKhmer).get(key);
        if (result === undefined && lang === "en") {
            let m = key.match(/^ស្តុក[៖:]\s*([\d,.]+)\s*(.*)$/);
            if (m) result = "Stock: " + m[1] + (m[2] ? " " + (unitPairs[m[2]] || m[2]) : "");
            m = key.match(/^ទំនិញ\s*(\d+)\s*មុខ\s*·\s*អាចកម្មង់\s*(\d+)\s*·\s*អស់ស្តុក\s*(\d+)\s*·\s*មិនទាន់បើកលក់\s*(\d+)$/);
            if (m) result = "Products " + m[1] + " · Orderable " + m[2] + " · Out of stock " + m[3] + " · Not yet for sale " + m[4];
            m = key.match(/^ទំនិញ\s*(\d+)\s*មុខ\s*·\s*អាចកម្មង់\s*(\d+)\s*·\s*អស់ស្តុក\s*(\d+)$/);
            if (m) result = "Products " + m[1] + " · Orderable " + m[2] + " · Out of stock " + m[3];
            m = key.match(/^(\d+)\s*មុខ$/); if (m) result = m[1] + " items";
            m = key.match(/^កន្ត្រក\s*(\d+)$/); if (m) result = "Cart " + m[1];
            m = key.match(/^បន្ថែមទៅកន្ត្រក\s+(.+)$/); if (m) result = "Add to cart: " + productName(m[1], "en");
            m = key.match(/^មើលព័ត៌មានលម្អិត\s+(.+)$/); if (m) result = "View details: " + productName(m[1], "en");
        }
        if (result === undefined && lang === "km") {
            let m = key.match(/^(?:Stock:|ស្តុក[៖:])\s*([\d,.]+)\s*(.*)$/i);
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
    const SKIP_TEXT = "script,style,noscript,svg,code,pre,textarea,[contenteditable=true],#accountName,#accountEmail,#fdSubtitle,[data-kc-lang-badge],[data-kc-language-toggle],#languageSection label";
    const SKIP_ATTR = "script,style,svg,[contenteditable=true],[data-kc-language-toggle],[data-kc-lang-badge],#fdSubtitle";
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
    global.KCStoreLanguage = { translateText, productName, getLanguage: () => language, setLanguage: applyLanguage };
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

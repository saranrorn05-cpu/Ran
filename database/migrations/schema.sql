-- MySQL 8.4 schema. Select the kc_store database in phpMyAdmin before running.
CREATE TABLE IF NOT EXISTS `users` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `email` VARCHAR(255) NULL,
  `name` VARCHAR(255) NULL,
  `role_name` VARCHAR(255) NULL,
  `status` VARCHAR(255) NULL,
  `password` VARCHAR(512) NULL,
  `wallet_balance` DECIMAL(18,2) NULL,
  `loyalty_points` BIGINT NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  UNIQUE KEY `uq_users_0` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `categories` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `name` VARCHAR(255) NULL,
  `status` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `restaurants` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `name` VARCHAR(255) NULL,
  `status` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `drivers` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `name` VARCHAR(255) NULL,
  `email` VARCHAR(255) NULL,
  `status` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `foods` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `category_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `restaurant_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `name` VARCHAR(255) NULL,
  `price` DECIMAL(18,2) NULL,
  `stock` BIGINT NULL,
  `status` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  KEY `ix_foods_0` (`category_id`,`status`),
  KEY `ix_foods_1` (`restaurant_id`),
  CONSTRAINT `ck_foods_0` CHECK (`stock` >= 0),
  CONSTRAINT `ck_foods_1` CHECK (`price` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orders` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `order_code` VARCHAR(255) NULL,
  `driver_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `restaurant_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `status` VARCHAR(255) NULL,
  `payment_status` VARCHAR(255) NULL,
  `payment_method` VARCHAR(255) NULL,
  `order_type` VARCHAR(255) NULL,
  `subtotal` DECIMAL(18,2) NULL,
  `discount` DECIMAL(18,2) NULL,
  `delivery_fee` DECIMAL(18,2) NULL,
  `total` DECIMAL(18,2) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  UNIQUE KEY `uq_orders_0` (`order_code`),
  KEY `ix_orders_0` (`user_id`,`created_at`),
  KEY `ix_orders_1` (`driver_id`,`created_at`),
  KEY `ix_orders_2` (`status`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_items` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `order_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
  `food_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `food_name` VARCHAR(255) NULL,
  `qty` BIGINT NOT NULL,
  `price` DECIMAL(18,2) NULL,
  `subtotal` DECIMAL(18,2) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  KEY `ix_order_items_0` (`order_id`),
  KEY `ix_order_items_1` (`food_id`),
  CONSTRAINT `fk_order_items_order_id` FOREIGN KEY (`order_id`) REFERENCES `orders` (`_id`) ON DELETE CASCADE,
  CONSTRAINT `ck_order_items_0` CHECK (`qty` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `carts` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
  `created_at` VARCHAR(40) NULL,
  `updated_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  UNIQUE KEY `uq_carts_0` (`user_id`),
  CONSTRAINT `fk_carts_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `favorites` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
  `created_at` VARCHAR(40) NULL,
  `updated_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  UNIQUE KEY `uq_favorites_0` (`user_id`),
  CONSTRAINT `fk_favorites_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `coupons` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `code` VARCHAR(255) NULL,
  `status` VARCHAR(255) NULL,
  `discount_value` DECIMAL(18,2) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  UNIQUE KEY `uq_coupons_0` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payment_webhooks` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `transaction_id` VARCHAR(255) NULL,
  `order_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `order_code` VARCHAR(255) NULL,
  `amount` DECIMAL(18,2) NULL,
  `status` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  UNIQUE KEY `uq_payment_webhooks_0` (`transaction_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `wallet_transactions` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `order_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `type` VARCHAR(255) NULL,
  `amount` DECIMAL(18,2) NULL,
  `points` BIGINT NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  KEY `ix_wallet_transactions_0` (`user_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `reviews` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `food_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `order_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `rating` DECIMAL(5,2) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  KEY `ix_reviews_0` (`food_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `order_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `is_read` BIGINT NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  KEY `ix_notifications_0` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `expenses` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `restaurant_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `amount` DECIMAL(18,2) NULL,
  `expense_date` VARCHAR(40) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `auth_otps` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `email` VARCHAR(255) NULL,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `purpose` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_resets` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `login_history` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `email` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_audit_logs` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `order_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `actor_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_messages` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `order_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `sender_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `target_user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  KEY `ix_chat_messages_0` (`order_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `banners` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `status` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contact_messages` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `email` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `farm_tasks` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `status` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `guides` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `title` VARCHAR(255) NULL,
  `status` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payout_requests` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `status` VARCHAR(255) NULL,
  `amount` DECIMAL(18,2) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `settings` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cart_items (
      cart_id VARCHAR(96) COLLATE utf8mb4_bin NOT NULL, `position` INT NOT NULL, food_id VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
      qty INT NOT NULL CHECK (qty > 0), variation VARCHAR(255) NULL, metadata JSON NOT NULL,
      PRIMARY KEY (cart_id, `position`), KEY ix_cart_food (food_id),
      FOREIGN KEY (cart_id) REFERENCES carts (_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS favorite_items (
      favorite_id VARCHAR(96) COLLATE utf8mb4_bin NOT NULL, `position` INT NOT NULL, food_id VARCHAR(96) COLLATE utf8mb4_bin NOT NULL,
      PRIMARY KEY (favorite_id, `position`), UNIQUE KEY uq_favorite_food (favorite_id, food_id),
      FOREIGN KEY (favorite_id) REFERENCES favorites (_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_payments (
      order_id VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY, method VARCHAR(255), status VARCHAR(255),
      amount DECIMAL(18,2), metadata JSON NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders (_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `wallet_topups` (
  `_id` VARCHAR(96) COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(96) COLLATE utf8mb4_bin NULL,
  `transaction_id` VARCHAR(255) NULL,
  `merchant_id` VARCHAR(255) NULL,
  `amount_cents` BIGINT NULL,
  `currency` VARCHAR(255) NULL,
  `status` VARCHAR(255) NULL,
  `created_at` VARCHAR(40) NULL,
  `extra` JSON NOT NULL,
  `present` JSON NOT NULL,
  UNIQUE KEY `uq_wallet_topups_0` (`transaction_id`),
  KEY `ix_wallet_topups_0` (`user_id`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

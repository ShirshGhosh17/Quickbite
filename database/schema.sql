-- ============================================================
--  Online Food Ordering System — Database Schema (MySQL)
-- ============================================================

CREATE DATABASE IF NOT EXISTS food_ordering_db;
USE food_ordering_db;

-- ------------------------------------------------------------
-- 1. USER ACCOUNT (base entity for all roles)
-- ------------------------------------------------------------
CREATE TABLE user_account (
  userid       INT AUTO_INCREMENT PRIMARY KEY,
  firstname    VARCHAR(50)  NOT NULL,
  lastname     VARCHAR(50)  NOT NULL,
  password     VARCHAR(255) NOT NULL,  -- bcrypt hashed
  email        VARCHAR(100) NOT NULL UNIQUE,
  role         ENUM('customer','restaurant','delivery_partner') NOT NULL,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- 2. CUSTOMER
-- ------------------------------------------------------------
CREATE TABLE customer (
  customerid   INT AUTO_INCREMENT PRIMARY KEY,
  userid       INT NOT NULL UNIQUE,
  phoneno      VARCHAR(15),
  address      TEXT,
  total_orders INT DEFAULT 0,
  FOREIGN KEY (userid) REFERENCES user_account(userid) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- 3. RESTAURANT
-- ------------------------------------------------------------
CREATE TABLE restaurant (
  restaurant_id INT AUTO_INCREMENT PRIMARY KEY,
  userid        INT NOT NULL UNIQUE,
  name          VARCHAR(100) NOT NULL,
  location      TEXT NOT NULL,
  contact_no    VARCHAR(15),
  rating        DECIMAL(2,1) DEFAULT 0.0 CHECK (rating BETWEEN 0 AND 5),
  FOREIGN KEY (userid) REFERENCES user_account(userid) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- 4. DELIVERY PARTNER
-- ------------------------------------------------------------
CREATE TABLE delivery_partner (
  delivery_partner_id INT AUTO_INCREMENT PRIMARY KEY,
  userid              INT NOT NULL UNIQUE,
  phoneno             VARCHAR(15),
  vehicle             VARCHAR(50),
  availability_status ENUM('available','busy','offline') DEFAULT 'available',
  FOREIGN KEY (userid) REFERENCES user_account(userid) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- 5. FOOD ITEM
-- ------------------------------------------------------------
CREATE TABLE food_item (
  food_id       INT AUTO_INCREMENT PRIMARY KEY,
  restaurant_id INT NOT NULL,
  name          VARCHAR(100) NOT NULL,
  price         DECIMAL(10,2) NOT NULL,
  category      VARCHAR(50),
  availability  BOOLEAN DEFAULT TRUE,
  FOREIGN KEY (restaurant_id) REFERENCES restaurant(restaurant_id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- 6. ORDER
-- ------------------------------------------------------------
CREATE TABLE `order` (
  order_id      INT AUTO_INCREMENT PRIMARY KEY,
  customer_id   INT NOT NULL,
  restaurant_id INT NOT NULL,
  total_amount  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  order_status  ENUM('pending','confirmed','preparing','out_for_delivery','delivered','cancelled') DEFAULT 'pending',
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id)   REFERENCES customer(customerid) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id) REFERENCES restaurant(restaurant_id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- 7. ORDER ITEM (junction: order ↔ food_item)
-- ------------------------------------------------------------
CREATE TABLE order_item (
  order_item_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT NOT NULL,
  food_id       INT NOT NULL,
  quantity      INT NOT NULL DEFAULT 1,
  unit_price    DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES `order`(order_id) ON DELETE CASCADE,
  FOREIGN KEY (food_id)  REFERENCES food_item(food_id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- 8. PAYMENT
-- ------------------------------------------------------------
CREATE TABLE payment (
  payment_id     INT AUTO_INCREMENT PRIMARY KEY,
  order_id       INT NOT NULL UNIQUE,
  payment_mode   ENUM('cash','card','upi','wallet') NOT NULL,
  payment_status ENUM('pending','success','failed','refunded') DEFAULT 'pending',
  payment_date   DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES `order`(order_id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- 9. DELIVERY
-- ------------------------------------------------------------
CREATE TABLE delivery (
  delivery_id         INT AUTO_INCREMENT PRIMARY KEY,
  order_id            INT NOT NULL UNIQUE,
  delivery_partner_id INT,
  delivery_status     ENUM('assigned','picked_up','in_transit','delivered','failed') DEFAULT 'assigned',
  pickup_time         DATETIME,
  delivery_time       DATETIME,
  FOREIGN KEY (order_id)            REFERENCES `order`(order_id) ON DELETE CASCADE,
  FOREIGN KEY (delivery_partner_id) REFERENCES delivery_partner(delivery_partner_id) ON DELETE SET NULL
);

-- ------------------------------------------------------------
-- SAMPLE DATA
-- ------------------------------------------------------------

-- Users
INSERT INTO user_account (firstname, lastname, password, email, role) VALUES
('Rahul',  'Sharma',  '$2b$10$examplehash1', 'rahul@example.com',    'customer'),
('Priya',  'Patel',   '$2b$10$examplehash2', 'priya@example.com',    'customer'),
('Spice',  'Garden',  '$2b$10$examplehash3', 'spice@example.com',    'restaurant'),
('Pizza',  'Palace',  '$2b$10$examplehash4', 'pizza@example.com',    'restaurant'),
('Arjun',  'Singh',   '$2b$10$examplehash5', 'arjun@example.com',    'delivery_partner'),
('Meena',  'Verma',   '$2b$10$examplehash6', 'meena@example.com',    'delivery_partner');

-- Customers
INSERT INTO customer (userid, phoneno, address) VALUES
(1, '9876543210', '12 MG Road, Delhi'),
(2, '9123456780', '45 Park Street, Mumbai');

-- Restaurants
INSERT INTO restaurant (userid, name, location, contact_no, rating) VALUES
(3, 'Spice Garden', 'Connaught Place, Delhi',  '011-23456789', 4.5),
(4, 'Pizza Palace', 'Bandra West, Mumbai',     '022-98765432', 4.2);

-- Delivery partners
INSERT INTO delivery_partner (userid, phoneno, vehicle, availability_status) VALUES
(5, '9001234567', 'Bike',    'available'),
(6, '9007654321', 'Scooter', 'available');

-- Food items
INSERT INTO food_item (restaurant_id, name, price, category, availability) VALUES
(1, 'Butter Chicken',   280.00, 'Main Course', TRUE),
(1, 'Paneer Tikka',     220.00, 'Starter',     TRUE),
(1, 'Garlic Naan',       40.00, 'Bread',        TRUE),
(2, 'Margherita Pizza', 299.00, 'Pizza',        TRUE),
(2, 'BBQ Chicken Pizza',349.00, 'Pizza',        TRUE),
(2, 'Garlic Bread',      99.00, 'Sides',        TRUE);

-- Orders
INSERT INTO `order` (customer_id, restaurant_id, total_amount, order_status) VALUES
(1, 1, 540.00, 'delivered'),
(2, 2, 448.00, 'preparing');

-- Order items
INSERT INTO order_item (order_id, food_id, quantity, unit_price) VALUES
(1, 1, 1, 280.00),
(1, 2, 1, 220.00),
(1, 3, 1,  40.00),
(2, 4, 1, 299.00),
(2, 6, 1,  99.00),
(2, 5, 1, 349.00);

-- Payments
INSERT INTO payment (order_id, payment_mode, payment_status) VALUES
(1, 'upi',  'success'),
(2, 'card', 'pending');

-- Deliveries
INSERT INTO delivery (order_id, delivery_partner_id, delivery_status, pickup_time, delivery_time) VALUES
(1, 1, 'delivered', '2024-01-15 13:10:00', '2024-01-15 13:45:00'),
(2, 2, 'assigned',   NULL, NULL);
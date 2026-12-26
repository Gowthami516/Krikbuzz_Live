CREATE DATABASE IF NOT EXISTS krikbuzz;
USE krikbuzz;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('fan','admin') NOT NULL DEFAULT 'fan',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS matches (
  id VARCHAR(40) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  team_a VARCHAR(80) NOT NULL,
  team_b VARCHAR(80) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'LIVE',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT IGNORE INTO matches(id,title,team_a,team_b,status)
VALUES ('demo','India vs Australia · Demo Match','India','Australia','LIVE');

CREATE TABLE IF NOT EXISTS balls (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  match_id VARCHAR(40) NOT NULL,
  seq INT NOT NULL,
  innings INT NOT NULL,
  over_number INT NOT NULL,
  ball_number INT NOT NULL,
  runs INT NOT NULL,
  extra_type VARCHAR(20) DEFAULT NULL,
  wickets INT NOT NULL DEFAULT 0,
  total_runs INT NOT NULL,
  total_wickets INT NOT NULL,
  legal_balls INT NOT NULL,
  commentary VARCHAR(500) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_match_seq(match_id,seq),
  FOREIGN KEY(match_id) REFERENCES matches(id)
);

CREATE TABLE IF NOT EXISTS predictions (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  match_id VARCHAR(40) NOT NULL,
  user_id BIGINT NOT NULL,
  innings INT NOT NULL,
  over_number INT NOT NULL,
  bucket ENUM('0-5','6-10','11+') NOT NULL,
  points INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_prediction(match_id,user_id,innings,over_number),
  FOREIGN KEY(match_id) REFERENCES matches(id),
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  match_id VARCHAR(40) NOT NULL,
  user_id BIGINT NOT NULL,
  name VARCHAR(100) NOT NULL,
  text VARCHAR(500) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(match_id) REFERENCES matches(id),
  FOREIGN KEY(user_id) REFERENCES users(id)
);

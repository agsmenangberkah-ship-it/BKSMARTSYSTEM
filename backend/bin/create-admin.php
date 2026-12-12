#!/usr/bin/env php
<?php

declare(strict_types=1);

/**
 * CLI Utility: Membuat akun Super Admin pertama dengan hashing Argon2id/Bcrypt.
 * Menjalankan: php backend/bin/create-admin.php <username> <full_name> [email]
 * Password diminta secara interaktif melalui STDIN (tidak disimpan dalam file SQL).
 */

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "Script ini hanya boleh dijalankan melalui CLI.\n");
    exit(1);
}

require_once __DIR__ . '/../src/Core/Env.php';
require_once __DIR__ . '/../src/Core/Database.php';
require_once __DIR__ . '/../src/Core/Security.php';

use App\Core\Database;
use App\Core\Env;
use App\Core\Security;

Env::load(__DIR__ . '/../.env');
$dbConfig = require __DIR__ . '/../config/database.php';
$pdo = Database::connect($dbConfig);

$username = $argv[1] ?? '';
$fullName = $argv[2] ?? '';
$email = $argv[3] ?? null;

if ($username === '' || $fullName === '') {
    fwrite(STDERR, "Penggunaan: php backend/bin/create-admin.php <username> \"<nama_lengkap>\" [email]\n");
    exit(1);
}

fwrite(STDOUT, "Masukkan password Super Admin (minimal 10 karakter): ");
$password = trim((string) fgets(STDIN));

if (mb_strlen($password) < 10) {
    fwrite(STDERR, "Gagal: password minimal 10 karakter.\n");
    exit(1);
}

$roleStmt = $pdo->prepare('SELECT id FROM roles WHERE code = :code LIMIT 1');
$roleStmt->execute(['code' => 'SUPER_ADMIN']);
$role = $roleStmt->fetch();

if (!$role) {
    fwrite(STDERR, "Gagal: role SUPER_ADMIN belum ditemukan. Jalankan seeder 001 terlebih dahulu.\n");
    exit(1);
}

$hash = Security::hashPassword($password);

$insert = $pdo->prepare(
    'INSERT INTO users (role_id, username, email, password_hash, full_name, is_active, must_change_password)
     VALUES (:role_id, :username, :email, :password_hash, :full_name, 1, 0)'
);
$insert->execute([
    'role_id' => $role['id'],
    'username' => $username,
    'email' => $email,
    'password_hash' => $hash,
    'full_name' => $fullName,
]);

fwrite(STDOUT, "Berhasil: akun Super Admin '{$username}' berhasil dibuat.\n");

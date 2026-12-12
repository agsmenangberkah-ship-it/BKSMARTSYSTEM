<?php

declare(strict_types=1);

namespace App\Modules\MasterData;

use App\Core\Request;
use App\Core\Response;
use App\Modules\Audit\AuditLogger;
use PDO;

final class AcademicYearController
{
    private readonly AuditLogger $audit;

    public function __construct(private readonly PDO $pdo)
    {
        $this->audit = new AuditLogger($pdo);
    }

    public function index(Request $request): void
    {
        $years = $this->pdo->query(
            'SELECT id, name, start_year, end_year, is_active, created_at, updated_at
             FROM academic_years
             ORDER BY start_year DESC, id DESC'
        )->fetchAll();

        $semStmt = $this->pdo->query(
            'SELECT id, academic_year_id, name, is_active, start_date, end_date
             FROM semesters
             ORDER BY academic_year_id DESC, FIELD(name, "Ganjil", "Genap")'
        );
        $semestersByYear = [];
        foreach ($semStmt->fetchAll() as $sem) {
            $semestersByYear[(int) $sem['academic_year_id']][] = [
                'id' => (int) $sem['id'],
                'academic_year_id' => (int) $sem['academic_year_id'],
                'name' => (string) $sem['name'],
                'is_active' => (bool) $sem['is_active'],
                'start_date' => $sem['start_date'],
                'end_date' => $sem['end_date'],
            ];
        }

        $items = array_map(static function (array $row) use ($semestersByYear): array {
            $id = (int) $row['id'];
            return [
                'id' => $id,
                'name' => (string) $row['name'],
                'start_year' => (int) $row['start_year'],
                'end_year' => (int) $row['end_year'],
                'is_active' => (bool) $row['is_active'],
                'semesters' => $semestersByYear[$id] ?? [],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
            ];
        }, $years);

        Response::success(['items' => $items], 'Daftar tahun pelajaran berhasil dimuat.');
    }

    public function show(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT * FROM academic_years WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Tahun pelajaran tidak ditemukan.', 404);
        }

        $semStmt = $this->pdo->prepare('SELECT * FROM semesters WHERE academic_year_id = :id ORDER BY FIELD(name, "Ganjil", "Genap")');
        $semStmt->execute(['id' => $id]);
        $row['is_active'] = (bool) $row['is_active'];
        $row['semesters'] = $semStmt->fetchAll();

        Response::success($row, 'Detail tahun pelajaran berhasil dimuat.');
    }

    public function store(Request $request): void
    {
        $startYear = (int) $request->input('start_year', 0);
        $endYear = (int) $request->input('end_year', 0);
        $name = trim((string) $request->input('name', ''));
        $isActive = (bool) $request->input('is_active', false);
        $activeSemester = trim((string) $request->input('active_semester', 'Ganjil'));

        if ($name === '' && $startYear > 0 && $endYear > 0) {
            $name = "{$startYear}/{$endYear}";
        }

        $errors = [];
        if ($startYear < 2000 || $startYear > 2100) {
            $errors['start_year'] = 'Tahun mulai tidak valid.';
        }
        if ($endYear !== $startYear + 1) {
            $errors['end_year'] = 'Tahun selesai harus 1 tahun setelah tahun mulai.';
        }
        if ($name === '') {
            $errors['name'] = 'Nama tahun pelajaran wajib diisi.';
        }
        if (!in_array($activeSemester, ['Ganjil', 'Genap'], true)) {
            $errors['active_semester'] = 'Semester aktif harus Ganjil atau Genap.';
        }
        if ($errors !== []) {
            Response::error('Data tahun pelajaran tidak valid.', 422, $errors);
        }

        $dup = $this->pdo->prepare('SELECT id FROM academic_years WHERE name = :name LIMIT 1');
        $dup->execute(['name' => $name]);
        if ($dup->fetch()) {
            Response::error('Nama tahun pelajaran sudah terdaftar.', 422, ['name' => 'Tahun pelajaran sudah ada.']);
        }

        $this->pdo->beginTransaction();
        try {
            if ($isActive) {
                $this->pdo->exec('UPDATE academic_years SET is_active = 0');
                $this->pdo->exec('UPDATE semesters SET is_active = 0');
            }

            $stmt = $this->pdo->prepare(
                'INSERT INTO academic_years (name, start_year, end_year, is_active) VALUES (:name, :start_year, :end_year, :is_active)'
            );
            $stmt->execute([
                'name' => $name,
                'start_year' => $startYear,
                'end_year' => $endYear,
                'is_active' => $isActive ? 1 : 0,
            ]);
            $yearId = (int) $this->pdo->lastInsertId();

            $semInsert = $this->pdo->prepare(
                'INSERT INTO semesters (academic_year_id, name, is_active) VALUES (:year_id, :name, :is_active)'
            );
            foreach (['Ganjil', 'Genap'] as $semName) {
                $semInsert->execute([
                    'year_id' => $yearId,
                    'name' => $semName,
                    'is_active' => ($isActive && $semName === $activeSemester) ? 1 : 0,
                ]);
            }

            if ($isActive) {
                $this->syncSystemSettings($name, $activeSemester);
            }

            $this->pdo->commit();
        } catch (\Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }

        $this->audit->log(
            $request,
            'master.academic_year.created',
            (int) ($request->authUser['id'] ?? 0) ?: null,
            'academic_year',
            $yearId,
            null,
            ['name' => $name, 'is_active' => $isActive]
        );

        Response::success(['id' => $yearId, 'name' => $name, 'is_active' => $isActive], 'Tahun pelajaran berhasil ditambahkan.', 201);
    }

    public function update(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT * FROM academic_years WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::error('Tahun pelajaran tidak ditemukan.', 404);
        }

        $startYear = (int) $request->input('start_year', $existing['start_year']);
        $endYear = (int) $request->input('end_year', $existing['end_year']);
        $name = trim((string) $request->input('name', $existing['name']));
        $isActive = (bool) $request->input('is_active', (bool) $existing['is_active']);
        $activeSemester = trim((string) $request->input('active_semester', 'Ganjil'));

        if ($endYear !== $startYear + 1) {
            Response::error('Tahun selesai harus 1 tahun setelah tahun mulai.', 422, ['end_year' => 'Rentang tahun tidak valid.']);
        }
        if (!in_array($activeSemester, ['Ganjil', 'Genap'], true)) {
            Response::error('Semester harus Ganjil atau Genap.', 422, ['active_semester' => 'Semester tidak valid.']);
        }

        $this->pdo->beginTransaction();
        try {
            if ($isActive) {
                $this->pdo->exec('UPDATE academic_years SET is_active = 0');
                $this->pdo->exec('UPDATE semesters SET is_active = 0');
            }

            $upd = $this->pdo->prepare(
                'UPDATE academic_years SET name = :name, start_year = :start_year, end_year = :end_year, is_active = :is_active WHERE id = :id'
            );
            $upd->execute([
                'name' => $name,
                'start_year' => $startYear,
                'end_year' => $endYear,
                'is_active' => $isActive ? 1 : 0,
                'id' => $id,
            ]);

            if ($isActive) {
                $semUpd = $this->pdo->prepare(
                    'UPDATE semesters SET is_active = CASE WHEN name = :sem THEN 1 ELSE 0 END WHERE academic_year_id = :id'
                );
                $semUpd->execute(['sem' => $activeSemester, 'id' => $id]);
                $this->syncSystemSettings($name, $activeSemester);
            }

            $this->pdo->commit();
        } catch (\Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }

        $this->audit->log(
            $request,
            'master.academic_year.updated',
            (int) ($request->authUser['id'] ?? 0) ?: null,
            'academic_year',
            $id,
            ['name' => $existing['name'], 'is_active' => (bool) $existing['is_active']],
            ['name' => $name, 'is_active' => $isActive, 'active_semester' => $activeSemester]
        );

        Response::success(['id' => $id, 'name' => $name, 'is_active' => $isActive], 'Tahun pelajaran berhasil diperbarui.');
    }

    public function destroy(Request $request): void
    {
        $id = (int) ($request->params['id'] ?? 0);
        $stmt = $this->pdo->prepare('SELECT * FROM academic_years WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::error('Tahun pelajaran tidak ditemukan.', 404);
        }
        if ((int) $existing['is_active'] === 1) {
            Response::error('Tahun pelajaran aktif tidak boleh dinonaktifkan/dihapus langsung. Aktifkan tahun pelajaran lain terlebih dahulu.', 422);
        }

        // Menjaga histori tahun pelajaran: cukup nonaktifkan, tidak menghapus histori akademik
        $upd = $this->pdo->prepare('UPDATE academic_years SET is_active = 0 WHERE id = :id');
        $upd->execute(['id' => $id]);
        $this->pdo->prepare('UPDATE semesters SET is_active = 0 WHERE academic_year_id = :id')->execute(['id' => $id]);

        $this->audit->log(
            $request,
            'master.academic_year.deactivated',
            (int) ($request->authUser['id'] ?? 0) ?: null,
            'academic_year',
            $id,
            ['name' => $existing['name']],
            ['is_active' => false]
        );

        Response::success(['id' => $id], 'Tahun pelajaran berstatus nonaktif (histori tetap tersimpan).');
    }

    private function syncSystemSettings(string $yearName, string $semesterName): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO system_settings (setting_key, setting_value, value_type, is_public)
             VALUES (:k, :v, "string", 1)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
        );
        $stmt->execute(['k' => 'active_academic_year', 'v' => $yearName]);
        $stmt->execute(['k' => 'active_semester', 'v' => $semesterName]);
    }
}

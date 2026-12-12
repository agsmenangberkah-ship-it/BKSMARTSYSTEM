<?php

declare(strict_types=1);

namespace App\Modules\MasterData;

use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Modules\Audit\AuditLogger;
use PDO;

final class SchoolController
{
    private readonly AuditLogger $audit;

    public function __construct(private readonly PDO $pdo)
    {
        $this->audit = new AuditLogger($pdo);
    }

    public function show(Request $request): void
    {
        $stmt = $this->pdo->query('SELECT * FROM school_profile ORDER BY id ASC LIMIT 1');
        $profile = $stmt->fetch();

        if (!$profile) {
            Response::error('Profil sekolah belum tersedia.', 404);
        }

        Response::success($profile, 'Profil sekolah berhasil dimuat.');
    }

    public function update(Request $request): void
    {
        $data = [
            'school_name' => trim((string) $request->input('school_name', '')),
            'education_level' => strtoupper(trim((string) $request->input('education_level', 'SMP'))),
            'npsn' => trim((string) $request->input('npsn', '')),
            'nss' => trim((string) $request->input('nss', '')),
            'address' => trim((string) $request->input('address', '')),
            'village' => trim((string) $request->input('village', '')),
            'district' => trim((string) $request->input('district', '')),
            'regency' => trim((string) $request->input('regency', '')),
            'province' => trim((string) $request->input('province', '')),
            'postal_code' => trim((string) $request->input('postal_code', '')),
            'phone' => trim((string) $request->input('phone', '')),
            'email' => trim((string) $request->input('email', '')),
            'website' => trim((string) $request->input('website', 'https://www.smpn1tjssmd.sch.id/')),
            'principal_name' => trim((string) $request->input('principal_name', '')),
            'principal_nip' => trim((string) $request->input('principal_nip', '')),
        ];

        $errors = Validator::validate($data, [
            'school_name' => ['required', 'min:3', 'max:150'],
            'website' => ['required', 'max:255'],
        ]);

        if (!in_array($data['education_level'], ['SD', 'SMP', 'SMA', 'SMK'], true)) {
            $errors['education_level'] = 'Jenjang pendidikan harus SD, SMP, SMA, atau SMK.';
        }
        if ($data['email'] !== '' && !filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Format email sekolah tidak valid.';
        }
        if ($errors !== []) {
            Response::error('Data profil sekolah tidak valid.', 422, $errors);
        }

        $old = $this->pdo->query('SELECT * FROM school_profile ORDER BY id ASC LIMIT 1')->fetch();
        $id = $old ? (int) $old['id'] : 1;

        $stmt = $this->pdo->prepare(
            'UPDATE school_profile
             SET school_name = :school_name,
                 education_level = :education_level,
                 npsn = :npsn,
                 nss = :nss,
                 address = :address,
                 village = :village,
                 district = :district,
                 regency = :regency,
                 province = :province,
                 postal_code = :postal_code,
                 phone = :phone,
                 email = :email,
                 website = :website,
                 principal_name = :principal_name,
                 principal_nip = :principal_nip,
                 updated_by = :updated_by
             WHERE id = :id'
        );

        $stmt->execute([
            'school_name' => $data['school_name'],
            'education_level' => $data['education_level'],
            'npsn' => $data['npsn'] !== '' ? $data['npsn'] : null,
            'nss' => $data['nss'] !== '' ? $data['nss'] : null,
            'address' => $data['address'] !== '' ? $data['address'] : null,
            'village' => $data['village'] !== '' ? $data['village'] : null,
            'district' => $data['district'] !== '' ? $data['district'] : null,
            'regency' => $data['regency'] !== '' ? $data['regency'] : null,
            'province' => $data['province'] !== '' ? $data['province'] : null,
            'postal_code' => $data['postal_code'] !== '' ? $data['postal_code'] : null,
            'phone' => $data['phone'] !== '' ? $data['phone'] : null,
            'email' => $data['email'] !== '' ? $data['email'] : null,
            'website' => $data['website'],
            'principal_name' => $data['principal_name'] !== '' ? $data['principal_name'] : null,
            'principal_nip' => $data['principal_nip'] !== '' ? $data['principal_nip'] : null,
            'updated_by' => (int) ($request->authUser['id'] ?? 0) ?: null,
            'id' => $id,
        ]);

        $updated = $this->pdo->query("SELECT * FROM school_profile WHERE id = {$id} LIMIT 1")->fetch();
        $this->audit->log(
            $request,
            'master.school.updated',
            (int) ($request->authUser['id'] ?? 0) ?: null,
            'school_profile',
            $id,
            is_array($old) ? ['school_name' => $old['school_name'], 'npsn' => $old['npsn']] : null,
            ['school_name' => $data['school_name'], 'npsn' => $data['npsn']]
        );

        Response::success($updated, 'Profil sekolah berhasil diperbarui.');
    }
}

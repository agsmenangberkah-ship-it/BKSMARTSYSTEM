<?php

declare(strict_types=1);

namespace App\Core;

final class Validator
{
    /**
     * @param array<string, mixed> $data
     * @param array<string, list<string>> $rules
     * @return array<string, string>
     */
    public static function validate(array $data, array $rules): array
    {
        $errors = [];

        foreach ($rules as $field => $fieldRules) {
            $value = $data[$field] ?? null;
            $strVal = is_string($value) ? trim($value) : '';

            foreach ($fieldRules as $rule) {
                if ($rule === 'required' && ($value === null || $strVal === '')) {
                    $errors[$field] = "Field {$field} wajib diisi.";
                    break;
                }
                if (str_starts_with($rule, 'min:')) {
                    $min = (int) substr($rule, 4);
                    if (mb_strlen($strVal) < $min) {
                        $errors[$field] = "Field {$field} minimal {$min} karakter.";
                        break;
                    }
                }
                if (str_starts_with($rule, 'max:')) {
                    $max = (int) substr($rule, 4);
                    if (mb_strlen($strVal) > $max) {
                        $errors[$field] = "Field {$field} maksimal {$max} karakter.";
                        break;
                    }
                }
            }
        }

        return $errors;
    }
}

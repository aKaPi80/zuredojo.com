-- =====================================================
-- ACTUALIZAR LÍMITE DE TAMAÑO DEL BUCKET MATERIALS
-- =====================================================
-- Este script aumenta el límite de tamaño de archivos a 100MB

-- Actualizar el límite de tamaño del bucket materials a 100MB
UPDATE storage.buckets
SET file_size_limit = 104857600  -- 100MB en bytes
WHERE id = 'materials';

-- Verificar el cambio
SELECT 
    id,
    name,
    public,
    file_size_limit / 1048576 as size_limit_mb,
    created_at
FROM storage.buckets
WHERE id = 'materials';
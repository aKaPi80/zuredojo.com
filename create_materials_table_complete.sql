-- =====================================================
-- CREAR TABLA DE MATERIALES Y CONFIGURAR PERMISOS
-- =====================================================
-- Este script crea la tabla app_0f148_materials si no existe
-- y configura las políticas RLS necesarias

-- 1. Crear la tabla si no existe
CREATE TABLE IF NOT EXISTS app_0f148_materials (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    material_type TEXT NOT NULL CHECK (material_type IN ('Video', 'PDF', 'Image', 'Link')),
    file_url TEXT NOT NULL,
    visibility TEXT NOT NULL CHECK (visibility IN ('General', 'Niños', 'Adultos', 'Profesores', 'Grado Específico', 'Selección Individual')),
    target_belts TEXT[] DEFAULT '{}',
    target_students TEXT[] DEFAULT '{}',
    organization_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2. Crear índices para mejorar el rendimiento
CREATE INDEX IF NOT EXISTS idx_materials_created_at ON app_0f148_materials(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_materials_visibility ON app_0f148_materials(visibility);
CREATE INDEX IF NOT EXISTS idx_materials_type ON app_0f148_materials(material_type);

-- 3. Habilitar RLS
ALTER TABLE app_0f148_materials ENABLE ROW LEVEL SECURITY;

-- 4. Eliminar políticas existentes si existen
DROP POLICY IF EXISTS "allow_all_read_materials" ON app_0f148_materials;
DROP POLICY IF EXISTS "allow_authenticated_insert_materials" ON app_0f148_materials;
DROP POLICY IF EXISTS "allow_authenticated_update_materials" ON app_0f148_materials;
DROP POLICY IF EXISTS "allow_authenticated_delete_materials" ON app_0f148_materials;

-- 5. Crear políticas RLS permisivas (todos los usuarios autenticados pueden hacer todo)
CREATE POLICY "allow_all_read_materials"
ON app_0f148_materials FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "allow_authenticated_insert_materials"
ON app_0f148_materials FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "allow_authenticated_update_materials"
ON app_0f148_materials FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "allow_authenticated_delete_materials"
ON app_0f148_materials FOR DELETE
TO authenticated
USING (true);

-- 6. Verificar que la tabla fue creada
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'app_0f148_materials'
ORDER BY ordinal_position;

-- 7. Verificar políticas RLS
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'app_0f148_materials';
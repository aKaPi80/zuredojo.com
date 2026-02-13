import React, { useState, useEffect } from 'react';
import { useRole } from '../contexts/RoleContext';
import { supabase } from '../lib/supabase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Textarea } from '../components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
import {
  BookOpen,
  Plus,
  Search,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  FileText,
  Image,
  Video,
  Link,
  Upload,
  Download,
  Eye,
  Filter,
  AlertTriangle
} from 'lucide-react';

interface Material {
  id: string;
  title: string;
  description?: string;
  material_type: 'Video' | 'PDF' | 'Image' | 'Link';
  file_url: string;
  visibility: 'General' | 'Niños' | 'Adultos' | 'Profesores' | 'Grado Específico' | 'Selección Individual';
  target_belts?: string[];
  target_students?: string[];
  organization_id?: string;
  created_at: string;
  updated_at: string;
}

interface Student {
  id: string;
  name: string;
  belt_level: string;
  category: string;
}

const Materials: React.FC = () => {
  const { isAdmin, isInstructor, isStudent, loading: roleLoading } = useRole();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<string>('all');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  
  const [newMaterial, setNewMaterial] = useState({
    title: '',
    description: '',
    material_type: 'PDF' as 'Video' | 'PDF' | 'Image' | 'Link',
    file_url: '',
    visibility: 'General' as 'General' | 'Niños' | 'Adultos' | 'Profesores' | 'Grado Específico' | 'Selección Individual',
    target_belts: [] as string[],
    target_students: [] as string[]
  });

  // Check if user has access
  const hasAccess = isAdmin || isInstructor;

  const beltLevels = [
    'White', 'White-Yellow', 'Yellow', 'Yellow-Orange', 'Orange', 'Orange-Green',
    'Green', 'Green-Blue', 'Blue', 'Blue-Brown', 'Brown', 'Brown-Black',
    'Black 1st Dan', 'Black 2nd Dan', 'Black 3rd Dan', 'Black 4th Dan',
    'Black 5th Dan', 'Black 6th Dan', 'Black 7th Dan', 'Black 8th Dan', 'Black 9th Dan',
    'Black 1st Poom', 'Black 2nd Poom', 'Black 3rd Poom'
  ];

  // File size limits (in bytes)
  const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
  const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB for videos
  const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB for images
  const MAX_PDF_SIZE = 50 * 1024 * 1024; // 50MB for PDFs

  useEffect(() => {
    if (!roleLoading) {
      fetchMaterials();
      if (hasAccess) {
        fetchStudents();
      }
    }
  }, [hasAccess, roleLoading]);

  const fetchMaterials = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('app_0f148_materials')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setMaterials(data || []);
    } catch (error: any) {
      console.error('Error fetching materials:', error);
      setError(`Error al cargar materiales: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const { data, error } = await supabase
        .from('app_0f148_students')
        .select('id, name, belt_level, category')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setStudents(data || []);
    } catch (error: any) {
      console.error('Error fetching students:', error);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const getMaxFileSize = (type: string): number => {
    switch (type) {
      case 'Video':
        return MAX_VIDEO_SIZE;
      case 'Image':
        return MAX_IMAGE_SIZE;
      case 'PDF':
        return MAX_PDF_SIZE;
      default:
        return MAX_FILE_SIZE;
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setUploadingFile(true);
      setError('');
      setSuccess('');

      // Check file size
      const maxSize = getMaxFileSize(newMaterial.material_type);
      if (file.size > maxSize) {
        throw new Error(
          `El archivo es demasiado grande. Tamaño máximo para ${newMaterial.material_type}: ${formatFileSize(maxSize)}. Tu archivo: ${formatFileSize(file.size)}`
        );
      }

      // Create a unique filename
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = `${fileName}`; // Remove 'materials/' prefix to avoid double nesting

      // Upload file to Supabase Storage
      const { data, error } = await supabase.storage
        .from('materials')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (error) throw error;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('materials')
        .getPublicUrl(filePath);

      // Determine material type based on file extension
      let materialType: 'Video' | 'PDF' | 'Image' | 'Link' = 'PDF';
      if (file.type.startsWith('image/')) {
        materialType = 'Image';
      } else if (file.type.startsWith('video/')) {
        materialType = 'Video';
      }

      setNewMaterial(prev => ({
        ...prev,
        file_url: urlData.publicUrl,
        material_type: materialType,
        title: prev.title || file.name.split('.')[0]
      }));

      setSuccess(`Archivo subido correctamente (${formatFileSize(file.size)})`);
    } catch (error: any) {
      console.error('Error uploading file:', error);
      setError(`Error al subir archivo: ${error.message}`);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAddMaterial = async () => {
    try {
      setError('');
      setSuccess('');

      if (!newMaterial.title || !newMaterial.file_url) {
        setError('Título y archivo/enlace son requeridos');
        return;
      }

      const { data, error } = await supabase
        .from('app_0f148_materials')
        .insert([newMaterial])
        .select()
        .single();

      if (error) throw error;

      await fetchMaterials();
      setShowAddDialog(false);
      setNewMaterial({
        title: '',
        description: '',
        material_type: 'PDF',
        file_url: '',
        visibility: 'General',
        target_belts: [],
        target_students: []
      });

      setSuccess('Material agregado correctamente');
    } catch (error: any) {
      console.error('Error adding material:', error);
      setError(`Error al agregar material: ${error.message}`);
    }
  };

  const handleUpdateMaterial = async () => {
    if (!editingMaterial) return;

    try {
      setError('');
      setSuccess('');

      const { error } = await supabase
        .from('app_0f148_materials')
        .update({
          title: editingMaterial.title,
          description: editingMaterial.description,
          material_type: editingMaterial.material_type,
          file_url: editingMaterial.file_url,
          visibility: editingMaterial.visibility,
          target_belts: editingMaterial.target_belts,
          target_students: editingMaterial.target_students,
          updated_at: new Date().toISOString()
        })
        .eq('id', editingMaterial.id);

      if (error) throw error;

      await fetchMaterials();
      setEditingMaterial(null);
      setSuccess('Material actualizado correctamente');
    } catch (error: any) {
      console.error('Error updating material:', error);
      setError(`Error al actualizar material: ${error.message}`);
    }
  };

  const handleDeleteMaterial = async (id: string) => {
    if (!confirm('¿Estás seguro de que quieres eliminar este material?')) return;

    try {
      setError('');
      setSuccess('');

      const { error } = await supabase
        .from('app_0f148_materials')
        .delete()
        .eq('id', id);

      if (error) throw error;

      await fetchMaterials();
      setSuccess('Material eliminado correctamente');
    } catch (error: any) {
      console.error('Error deleting material:', error);
      setError(`Error al eliminar material: ${error.message}`);
    }
  };

  const getMaterialTypeIcon = (type: string) => {
    switch (type) {
      case 'Video':
        return <Video className="w-4 h-4" />;
      case 'PDF':
        return <FileText className="w-4 h-4" />;
      case 'Image':
        return <Image className="w-4 h-4" />;
      case 'Link':
        return <Link className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const getMaterialTypeColor = (type: string) => {
    switch (type) {
      case 'Video':
        return 'bg-red-100 text-red-800';
      case 'PDF':
        return 'bg-blue-100 text-blue-800';
      case 'Image':
        return 'bg-green-100 text-green-800';
      case 'Link':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getVisibilityColor = (visibility: string) => {
    switch (visibility) {
      case 'General':
        return 'bg-gray-100 text-gray-800';
      case 'Niños':
        return 'bg-blue-100 text-blue-800';
      case 'Adultos':
        return 'bg-green-100 text-green-800';
      case 'Profesores':
        return 'bg-purple-100 text-purple-800';
      case 'Grado Específico':
        return 'bg-orange-100 text-orange-800';
      case 'Selección Individual':
        return 'bg-pink-100 text-pink-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredMaterials = materials.filter(material => {
    const matchesSearch = material.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (material.description && material.description.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesType = typeFilter === 'all' || material.material_type === typeFilter;
    const matchesVisibility = visibilityFilter === 'all' || material.visibility === visibilityFilter;
    
    return matchesSearch && matchesType && matchesVisibility;
  });

  if (roleLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Verificando permisos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Gestión de Materiales</h1>
          <p className="text-gray-600">Administra recursos educativos y materiales de entrenamiento</p>
        </div>
        {hasAccess && (
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogTrigger asChild>
              <Button className="flex items-center space-x-2">
                <Plus className="w-4 h-4" />
                <span>Agregar Material</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Agregar Nuevo Material</DialogTitle>
                <DialogDescription>
                  Sube archivos, imágenes o agrega enlaces a materiales educativos
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Título *</Label>
                    <Input
                      id="title"
                      value={newMaterial.title}
                      onChange={(e) => setNewMaterial(prev => ({ ...prev, title: e.target.value }))}
                      placeholder="Nombre del material"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="material_type">Tipo de Material</Label>
                    <Select value={newMaterial.material_type} onValueChange={(value: 'Video' | 'PDF' | 'Image' | 'Link') => setNewMaterial(prev => ({ ...prev, material_type: value }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PDF">Documento PDF</SelectItem>
                        <SelectItem value="Image">Imagen</SelectItem>
                        <SelectItem value="Video">Video</SelectItem>
                        <SelectItem value="Link">Enlace Web</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Descripción</Label>
                  <Textarea
                    id="description"
                    value={newMaterial.description}
                    onChange={(e) => setNewMaterial(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Descripción del material..."
                    rows={3}
                  />
                </div>

                {/* File Upload or URL Input */}
                <div className="space-y-2">
                  <Label>Archivo o Enlace *</Label>
                  {newMaterial.material_type === 'Link' ? (
                    <Input
                      type="url"
                      value={newMaterial.file_url}
                      onChange={(e) => setNewMaterial(prev => ({ ...prev, file_url: e.target.value }))}
                      placeholder="https://ejemplo.com/recurso"
                    />
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2 text-sm text-gray-600 bg-blue-50 p-3 rounded-md">
                        <AlertTriangle className="w-4 h-4 text-blue-600" />
                        <span>
                          Tamaño máximo: {newMaterial.material_type === 'Video' ? '100MB' : newMaterial.material_type === 'Image' ? '10MB' : '50MB'}
                        </span>
                      </div>
                      <Input
                        type="file"
                        onChange={handleFileUpload}
                        disabled={uploadingFile}
                        accept={newMaterial.material_type === 'Image' ? 'image/*' : newMaterial.material_type === 'Video' ? 'video/*' : '.pdf,.doc,.docx'}
                      />
                      {uploadingFile && (
                        <div className="flex items-center space-x-2 text-sm text-blue-600">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                          <span>Subiendo archivo...</span>
                        </div>
                      )}
                      {newMaterial.file_url && (
                        <div className="flex items-center space-x-2 text-sm text-green-600">
                          <CheckCircle className="w-4 h-4" />
                          <span>Archivo subido correctamente</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="visibility">Visibilidad</Label>
                  <Select value={newMaterial.visibility} onValueChange={(value: 'General' | 'Niños' | 'Adultos' | 'Profesores' | 'Grado Específico' | 'Selección Individual') => setNewMaterial(prev => ({ ...prev, visibility: value }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="General">General (Todos)</SelectItem>
                      <SelectItem value="Niños">Solo Niños</SelectItem>
                      <SelectItem value="Adultos">Solo Adultos</SelectItem>
                      <SelectItem value="Profesores">Solo Profesores</SelectItem>
                      <SelectItem value="Grado Específico">Grados Específicos</SelectItem>
                      <SelectItem value="Selección Individual">Estudiantes Específicos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Conditional fields based on visibility */}
                {newMaterial.visibility === 'Grado Específico' && (
                  <div className="space-y-2">
                    <Label>Grados Objetivo</Label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto border rounded-md p-3">
                      {beltLevels.map(belt => (
                        <label key={belt} className="flex items-center space-x-2 text-sm">
                          <input
                            type="checkbox"
                            checked={newMaterial.target_belts.includes(belt)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setNewMaterial(prev => ({ ...prev, target_belts: [...prev.target_belts, belt] }));
                              } else {
                                setNewMaterial(prev => ({ ...prev, target_belts: prev.target_belts.filter(b => b !== belt) }));
                              }
                            }}
                          />
                          <span>{belt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {newMaterial.visibility === 'Selección Individual' && (
                  <div className="space-y-2">
                    <Label>Estudiantes Objetivo</Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-48 overflow-y-auto border rounded-md p-3">
                      {students.map(student => (
                        <label key={student.id} className="flex items-center space-x-2 text-sm">
                          <input
                            type="checkbox"
                            checked={newMaterial.target_students.includes(student.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setNewMaterial(prev => ({ ...prev, target_students: [...prev.target_students, student.id] }));
                              } else {
                                setNewMaterial(prev => ({ ...prev, target_students: prev.target_students.filter(s => s !== student.id) }));
                              }
                            }}
                          />
                          <span>{student.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                  Cancelar
                </Button>
                <Button onClick={handleAddMaterial} disabled={uploadingFile}>
                  Agregar Material
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Success/Error Messages */}
      {success && (
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <XCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Materiales</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{materials.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Videos</CardTitle>
            <Video className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {materials.filter(m => m.material_type === 'Video').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Documentos</CardTitle>
            <FileText className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {materials.filter(m => m.material_type === 'PDF').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Imágenes</CardTitle>
            <Image className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {materials.filter(m => m.material_type === 'Image').length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Filter className="w-5 h-5 mr-2" />
            Filtros de Búsqueda
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center space-x-2">
              <Search className="w-4 h-4 text-gray-400" />
              <Input
                placeholder="Buscar materiales..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filtrar por tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los tipos</SelectItem>
                <SelectItem value="Video">Videos</SelectItem>
                <SelectItem value="PDF">Documentos PDF</SelectItem>
                <SelectItem value="Image">Imágenes</SelectItem>
                <SelectItem value="Link">Enlaces</SelectItem>
              </SelectContent>
            </Select>
            <Select value={visibilityFilter} onValueChange={setVisibilityFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filtrar por visibilidad" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las visibilidades</SelectItem>
                <SelectItem value="General">General</SelectItem>
                <SelectItem value="Niños">Niños</SelectItem>
                <SelectItem value="Adultos">Adultos</SelectItem>
                <SelectItem value="Profesores">Profesores</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Materials Table */}
      <Card>
        <CardHeader>
          <CardTitle>Lista de Materiales</CardTitle>
          <CardDescription>
            {filteredMaterials.length} material(es) encontrado(s)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">Cargando materiales...</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Título</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Visibilidad</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMaterials.map((material) => (
                  <TableRow key={material.id}>
                    <TableCell className="font-medium">
                      <div>
                        <p className="font-semibold">{material.title}</p>
                        {material.description && (
                          <p className="text-sm text-gray-600 truncate max-w-xs">
                            {material.description}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getMaterialTypeColor(material.material_type)}>
                        <div className="flex items-center space-x-1">
                          {getMaterialTypeIcon(material.material_type)}
                          <span>{material.material_type}</span>
                        </div>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getVisibilityColor(material.visibility)}>
                        {material.visibility}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(material.created_at).toLocaleDateString('es-ES')}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => window.open(material.file_url, '_blank')}
                          title="Ver material"
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = material.file_url;
                            link.download = material.title;
                            link.click();
                          }}
                          title="Descargar"
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                        {hasAccess && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingMaterial(material)}
                              title="Editar material"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteMaterial(material.id)}
                              title="Eliminar material"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit Material Dialog */}
      {editingMaterial && (
        <Dialog open={!!editingMaterial} onOpenChange={() => setEditingMaterial(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Editar Material</DialogTitle>
              <DialogDescription>
                Modifica la información del material
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-title">Título</Label>
                  <Input
                    id="edit-title"
                    value={editingMaterial.title}
                    onChange={(e) => setEditingMaterial(prev => prev ? { ...prev, title: e.target.value } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-type">Tipo de Material</Label>
                  <Select 
                    value={editingMaterial.material_type} 
                    onValueChange={(value: 'Video' | 'PDF' | 'Image' | 'Link') => 
                      setEditingMaterial(prev => prev ? { ...prev, material_type: value } : null)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PDF">Documento PDF</SelectItem>
                      <SelectItem value="Image">Imagen</SelectItem>
                      <SelectItem value="Video">Video</SelectItem>
                      <SelectItem value="Link">Enlace Web</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-description">Descripción</Label>
                <Textarea
                  id="edit-description"
                  value={editingMaterial.description || ''}
                  onChange={(e) => setEditingMaterial(prev => prev ? { ...prev, description: e.target.value } : null)}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-url">URL del Archivo</Label>
                <Input
                  id="edit-url"
                  value={editingMaterial.file_url}
                  onChange={(e) => setEditingMaterial(prev => prev ? { ...prev, file_url: e.target.value } : null)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-visibility">Visibilidad</Label>
                <Select 
                  value={editingMaterial.visibility} 
                  onValueChange={(value: 'General' | 'Niños' | 'Adultos' | 'Profesores' | 'Grado Específico' | 'Selección Individual') => 
                    setEditingMaterial(prev => prev ? { ...prev, visibility: value } : null)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="General">General (Todos)</SelectItem>
                    <SelectItem value="Niños">Solo Niños</SelectItem>
                    <SelectItem value="Adultos">Solo Adultos</SelectItem>
                    <SelectItem value="Profesores">Solo Profesores</SelectItem>
                    <SelectItem value="Grado Específico">Grados Específicos</SelectItem>
                    <SelectItem value="Selección Individual">Estudiantes Específicos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingMaterial(null)}>
                Cancelar
              </Button>
              <Button onClick={handleUpdateMaterial}>
                Guardar Cambios
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default Materials;
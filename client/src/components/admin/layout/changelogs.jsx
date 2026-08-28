import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Edit, Trash2 } from 'lucide-react';
import changelogServices from '../../../services/changelogServices';
import productServices from '../../../services/productServices';

const ChangelogsAdmin = () => {
  const [changelogs, setChangelogs] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLog, setEditingLog] = useState(null);
  
  const [formData, setFormData] = useState({
    product_id: '',
    version: '',
    title: '',
    description: '',
    improvements: '',
    fixes: '',
    breaking_changes: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cData, pData] = await Promise.all([
        changelogServices.getChangelogs(),
        productServices.getProducts()
      ]);
      setChangelogs(cData);
      setProducts(pData);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenDialog = (log = null) => {
    if (log) {
      setEditingLog(log);
      setFormData({
        product_id: log.product_id,
        version: log.version,
        title: log.title,
        description: log.description || '',
        improvements: (log.improvements || []).join('\n'),
        fixes: (log.fixes || []).join('\n'),
        breaking_changes: (log.breaking_changes || []).join('\n'),
      });
    } else {
      setEditingLog(null);
      setFormData({
        product_id: products.length > 0 ? products[0].id : '',
        version: '',
        title: '',
        description: '',
        improvements: '',
        fixes: '',
        breaking_changes: '',
      });
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Convert newline separated text to arrays, filtering out empty lines
    const payload = {
      ...formData,
      improvements: formData.improvements.split('\n').map(s => s.trim()).filter(Boolean),
      fixes: formData.fixes.split('\n').map(s => s.trim()).filter(Boolean),
      breaking_changes: formData.breaking_changes.split('\n').map(s => s.trim()).filter(Boolean),
    };

    try {
      if (editingLog) {
        await changelogServices.updateChangelog(editingLog.id, payload);
      } else {
        await changelogServices.createChangelog(payload);
      }
      setIsDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error("Error saving changelog:", error);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this release?")) {
      try {
        await changelogServices.deleteChangelog(id);
        fetchData();
      } catch (error) {
        console.error("Error deleting changelog:", error);
      }
    }
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-foreground">Releases (Changelog)</h1>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()} className="bg-red-700 hover:bg-red-800 text-white flex items-center gap-2">
              <Plus size={16} /> Add Release
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingLog ? 'Edit Release' : 'Add Release'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Product</label>
                  <Select value={formData.product_id} onValueChange={value => setFormData({...formData, product_id: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select product" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Version</label>
                  <Input 
                    value={formData.version} 
                    onChange={e => setFormData({...formData, version: e.target.value})} 
                    placeholder="e.g. 2.7.1" 
                    required 
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium">Title</label>
                <Input 
                  value={formData.title} 
                  onChange={e => setFormData({...formData, title: e.target.value})} 
                  placeholder="e.g. Reliability, Performance Gains, and User Experience Polish" 
                  required 
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Description Summary</label>
                <Textarea 
                  value={formData.description} 
                  onChange={e => setFormData({...formData, description: e.target.value})} 
                  rows={3}
                  placeholder="Summary of this release..." 
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Improvements <span className="text-xs text-muted-foreground">(1 per line)</span></label>
                  <Textarea 
                    value={formData.improvements} 
                    onChange={e => setFormData({...formData, improvements: e.target.value})} 
                    rows={5}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Fixes <span className="text-xs text-muted-foreground">(1 per line)</span></label>
                  <Textarea 
                    value={formData.fixes} 
                    onChange={e => setFormData({...formData, fixes: e.target.value})} 
                    rows={5}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Patches <span className="text-xs text-muted-foreground">(1 per line)</span></label>
                  <Textarea 
                    value={formData.breaking_changes} 
                    onChange={e => setFormData({...formData, breaking_changes: e.target.value})} 
                    rows={5}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button type="submit" className="bg-red-700 hover:bg-red-800 text-white">
                  {editingLog ? 'Update' : 'Create'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-card border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
              </TableRow>
            ) : changelogs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No releases found</TableCell>
              </TableRow>
            ) : (
              changelogs.map((log) => {
                const p = products.find(prod => prod.id === log.product_id);
                return (
                  <TableRow key={log.id}>
                    <TableCell className="font-medium text-muted-foreground">{p ? p.name : 'Unknown'}</TableCell>
                    <TableCell className="font-mono font-semibold">{log.version}</TableCell>
                    <TableCell>{log.title}</TableCell>
                    <TableCell>{new Date(log.published_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(log)}>
                        <Edit size={16} className="text-muted-foreground" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(log.id)}>
                        <Trash2 size={16} className="text-red-500" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default ChangelogsAdmin;

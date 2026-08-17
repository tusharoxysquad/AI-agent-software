import React, { useState, useRef } from 'react';
import {
  Box, Paper, Typography, Button, Stepper, Step, StepLabel,
  TextField, Grid, MenuItem, Switch, FormControlLabel, Divider,
  Alert, CircularProgress, Chip, LinearProgress, Table, TableBody,
  TableCell, TableHead, TableRow, Select, FormControl, InputLabel,
} from '@mui/material';
import { ArrowBack, ArrowForward, Check, Upload, CloudUpload } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { useCreateCampaignMutation } from '../store/api/campaignApi';
import { usePreviewImportMutation, useConfirmImportMutation } from '../store/api/contactApi';
import { buildFormData } from '../utils';

const STEPS = ['Campaign Details', 'Upload Contacts', 'Map Columns', 'Preview', 'AI Agent', 'Calling Config', 'Review & Create'];

const DEFAULT_CAMPAIGN = {
  name: '', description: '', objective: '',
  agentName: 'AI Assistant', agentPrompt: '', callScript: '',
  openingMessage: '', closingMessage: '',
  maxRetries: 2, retryDelay: 300, concurrency: 1,
  countryCode: 'IN', callerId: '', maxCallDuration: 300,
  recordCalls: false, aiDisclosureEnabled: true,
  callingHours: { start: '09:00', end: '18:00', timezone: 'Asia/Kolkata', daysOfWeek: [1, 2, 3, 4, 5] },
};

export default function CreateCampaignPage() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [step, setStep] = useState(0);
  const [campaign, setCampaign] = useState(DEFAULT_CAMPAIGN);
  const [file, setFile] = useState(null);
  const [columnMap, setColumnMap] = useState({});
  const [preview, setPreview] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [createdCampaignId, setCreatedCampaignId] = useState(null);
  const fileRef = useRef();

  const [createCampaign, { isLoading: creating }] = useCreateCampaignMutation();
  const [previewImport, { isLoading: previewing }] = usePreviewImportMutation();
  const [confirmImport, { isLoading: importing }] = useConfirmImportMutation();

  const update = (field, value) => setCampaign((p) => ({ ...p, [field]: value }));
  const updateHours = (field, value) => setCampaign((p) => ({ ...p, callingHours: { ...p.callingHours, [field]: value } }));

  const handleFileChange = (e) => {
    const f = e.target.files[0];
    if (f) { setFile(f); setPreview(null); setColumnMap({}); }
  };

  const handlePreview = async () => {
    if (!file) return;
    try {
      const fd = buildFormData({ file, columnMap: columnMap, countryCode: campaign.countryCode });
      const res = await previewImport(fd).unwrap();
      setPreview(res.data);
      if (res.data.detectedColumnMap) setColumnMap(res.data.detectedColumnMap);
    } catch (err) {
      enqueueSnackbar(err?.data?.message || 'Preview failed', { variant: 'error' });
    }
  };

  const handleCreateCampaign = async () => {
    try {
      const res = await createCampaign(campaign).unwrap();
      setCreatedCampaignId(res.data._id);
      return res.data._id;
    } catch (err) {
      enqueueSnackbar(err?.data?.message || 'Failed to create campaign', { variant: 'error' });
      return null;
    }
  };

  const handleConfirmImport = async (campaignId) => {
    if (!file) return;
    try {
      const fd = buildFormData({ file, campaignId, columnMap, countryCode: campaign.countryCode });
      const res = await confirmImport(fd).unwrap();
      setImportResult(res.data);
      enqueueSnackbar(`Imported ${res.data.imported} contacts`, { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err?.data?.message || 'Import failed', { variant: 'error' });
    }
  };

  const handleNext = async () => {
    if (step === 1 && file && !preview) {
      await handlePreview();
      return;
    }
    if (step === 3 && !preview) {
      enqueueSnackbar('Please upload and preview a file first', { variant: 'warning' });
      return;
    }
    if (step === STEPS.length - 1) {
      // Final step: create campaign then import
      let cid = createdCampaignId;
      if (!cid) {
        cid = await handleCreateCampaign();
        if (!cid) return;
      }
      if (file && !importResult) {
        await handleConfirmImport(cid);
      }
      enqueueSnackbar('Campaign created successfully!', { variant: 'success' });
      navigate(`/campaigns/${cid}`);
      return;
    }
    setStep((s) => s + 1);
  };

  const canNext = () => {
    if (step === 0) return campaign.name.trim().length > 0;
    if (step === 1) return !!file;
    return true;
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/campaigns')} variant="outlined" size="small">Back</Button>
        <Typography variant="h5" fontWeight={700}>Create Campaign</Typography>
      </Box>

      <Stepper activeStep={step} alternativeLabel sx={{ mb: 4 }}>
        {STEPS.map((label) => (
          <Step key={label}><StepLabel sx={{ '& .MuiStepLabel-label': { fontSize: 12 } }}>{label}</StepLabel></Step>
        ))}
      </Stepper>

      <Paper sx={{ p: 3, borderRadius: 2, mb: 3 }}>
        {/* Step 0: Campaign Details */}
        {step === 0 && (
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <Typography variant="h6" fontWeight={600} gutterBottom>Campaign Details</Typography>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField label="Campaign Name *" fullWidth value={campaign.name} onChange={(e) => update('name', e.target.value)} />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField label="Objective" fullWidth value={campaign.objective} onChange={(e) => update('objective', e.target.value)} placeholder="e.g. Generate leads for product X" />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Description" fullWidth multiline rows={2} value={campaign.description} onChange={(e) => update('description', e.target.value)} />
            </Grid>
          </Grid>
        )}

        {/* Step 1: Upload */}
        {step === 1 && (
          <Box>
            <Typography variant="h6" fontWeight={600} gutterBottom>Upload Contacts</Typography>
            <Typography color="text.secondary" variant="body2" sx={{ mb: 3 }}>
              Upload an Excel (.xlsx, .xls) or CSV file containing your contacts.
            </Typography>
            <Box
              sx={{ border: '2px dashed', borderColor: file ? 'success.main' : 'divider', borderRadius: 2, p: 4, textAlign: 'center', cursor: 'pointer', bgcolor: file ? 'success.50' : 'grey.50', '&:hover': { borderColor: 'primary.main' } }}
              onClick={() => fileRef.current?.click()}
            >
              <CloudUpload sx={{ fontSize: 48, color: file ? 'success.main' : 'text.disabled', mb: 1 }} />
              {file ? (
                <Box>
                  <Typography fontWeight={600} color="success.main">{file.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{(file.size / 1024).toFixed(1)} KB</Typography>
                </Box>
              ) : (
                <Box>
                  <Typography fontWeight={600}>Click to upload or drag & drop</Typography>
                  <Typography variant="caption" color="text.secondary">.xlsx, .xls, .csv — max 10MB</Typography>
                </Box>
              )}
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={handleFileChange} />
            </Box>
            {file && (
              <Box sx={{ mt: 2, textAlign: 'center' }}>
                <Button variant="outlined" onClick={handlePreview} disabled={previewing}>
                  {previewing ? <CircularProgress size={18} sx={{ mr: 1 }} /> : null}
                  Preview Import
                </Button>
              </Box>
            )}
          </Box>
        )}

        {/* Step 2: Column Mapping */}
        {step === 2 && preview && (
          <Box>
            <Typography variant="h6" fontWeight={600} gutterBottom>Map Columns</Typography>
            <Typography color="text.secondary" variant="body2" sx={{ mb: 3 }}>
              Map your spreadsheet columns to contact fields. Phone is required.
            </Typography>
            <Grid container spacing={2}>
              {['phone', 'name', 'email', 'company'].map((field) => (
                <Grid item xs={12} sm={6} key={field}>
                  <FormControl fullWidth size="small">
                    <InputLabel>{field.charAt(0).toUpperCase() + field.slice(1)} Column {field === 'phone' ? '*' : ''}</InputLabel>
                    <Select
                      value={columnMap[field] || ''}
                      label={`${field.charAt(0).toUpperCase() + field.slice(1)} Column ${field === 'phone' ? '*' : ''}`}
                      onChange={(e) => setColumnMap((p) => ({ ...p, [field]: e.target.value }))}
                    >
                      <MenuItem value="">— Not mapped —</MenuItem>
                      {(preview.headers || []).map((h) => <MenuItem key={h} value={h}>{h}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
              ))}
            </Grid>
          </Box>
        )}

        {/* Step 3: Preview */}
        {step === 3 && preview && (
          <Box>
            <Typography variant="h6" fontWeight={600} gutterBottom>Import Preview</Typography>
            <Grid container spacing={2} sx={{ mb: 3 }}>
              {[
                { label: 'Total Rows', value: preview.totalRows, color: 'text.primary' },
                { label: 'Valid', value: preview.validCount, color: 'success.main' },
                { label: 'Invalid', value: preview.invalidCount, color: 'error.main' },
                { label: 'Duplicates', value: preview.duplicateCount, color: 'warning.main' },
              ].map(({ label, value, color }) => (
                <Grid item xs={6} sm={3} key={label}>
                  <Paper sx={{ p: 2, textAlign: 'center', borderRadius: 2 }}>
                    <Typography variant="h4" fontWeight={700} color={color}>{value}</Typography>
                    <Typography variant="caption" color="text.secondary">{label}</Typography>
                  </Paper>
                </Grid>
              ))}
            </Grid>
            {preview.validCount === 0 && (
              <Alert severity="error" sx={{ mb: 2 }}>No valid contacts found. Please check your file and column mapping.</Alert>
            )}
            {preview.preview?.length > 0 && (
              <Box>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>Sample (first 20 rows)</Typography>
                <Box sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Name</TableCell>
                        <TableCell>Phone</TableCell>
                        <TableCell>Valid</TableCell>
                        <TableCell>Reason</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {preview.preview.slice(0, 10).map((row, i) => (
                        <TableRow key={i}>
                          <TableCell>{row.name || '—'}</TableCell>
                          <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>{row.normalized || row.rawPhone}</TableCell>
                          <TableCell>
                            <Chip label={row.valid && !row.duplicate ? 'Valid' : row.duplicate ? 'Duplicate' : 'Invalid'} size="small" color={row.valid && !row.duplicate ? 'success' : 'error'} />
                          </TableCell>
                          <TableCell sx={{ fontSize: 12, color: 'text.secondary' }}>{row.reason || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              </Box>
            )}
          </Box>
        )}

        {/* Step 4: AI Agent */}
        {step === 4 && (
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <Typography variant="h6" fontWeight={600} gutterBottom>AI Agent Configuration</Typography>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField label="Agent Name" fullWidth value={campaign.agentName} onChange={(e) => update('agentName', e.target.value)} />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Opening Message"
                fullWidth
                value={campaign.openingMessage}
                onChange={(e) => update('openingMessage', e.target.value)}
                placeholder="Hello, am I speaking with {{name}}?"
                helperText="Use {{name}}, {{company}}, {{phoneNumber}} as variables"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Agent Instructions / Prompt"
                fullWidth
                multiline
                rows={5}
                value={campaign.agentPrompt}
                onChange={(e) => update('agentPrompt', e.target.value)}
                placeholder="You are an AI voice representative calling on behalf of the company. Your job is to..."
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Call Script"
                fullWidth
                multiline
                rows={4}
                value={campaign.callScript}
                onChange={(e) => update('callScript', e.target.value)}
                placeholder="Qualification questions, FAQ, key talking points..."
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Closing Message"
                fullWidth
                value={campaign.closingMessage}
                onChange={(e) => update('closingMessage', e.target.value)}
                placeholder="Thank you for your time. Have a great day!"
              />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={<Switch checked={campaign.aiDisclosureEnabled} onChange={(e) => update('aiDisclosureEnabled', e.target.checked)} />}
                label="AI Disclosure Enabled (agent will disclose it is an AI)"
              />
            </Grid>
          </Grid>
        )}

        {/* Step 5: Calling Config */}
        {step === 5 && (
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <Typography variant="h6" fontWeight={600} gutterBottom>Calling Configuration</Typography>
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField label="Country Code" fullWidth value={campaign.countryCode} onChange={(e) => update('countryCode', e.target.value)} helperText="ISO 3166-1 alpha-2 (e.g. IN, US)" />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField label="Caller ID" fullWidth value={campaign.callerId} onChange={(e) => update('callerId', e.target.value)} placeholder="+91XXXXXXXXXX" />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField label="Concurrency" type="number" fullWidth value={campaign.concurrency} onChange={(e) => update('concurrency', +e.target.value)} inputProps={{ min: 1, max: 20 }} helperText="Simultaneous calls" />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField label="Max Retries" type="number" fullWidth value={campaign.maxRetries} onChange={(e) => update('maxRetries', +e.target.value)} inputProps={{ min: 0, max: 10 }} />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField label="Retry Delay (seconds)" type="number" fullWidth value={campaign.retryDelay} onChange={(e) => update('retryDelay', +e.target.value)} inputProps={{ min: 60 }} />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField label="Max Call Duration (seconds)" type="number" fullWidth value={campaign.maxCallDuration} onChange={(e) => update('maxCallDuration', +e.target.value)} inputProps={{ min: 30, max: 3600 }} />
            </Grid>
            <Grid item xs={12}>
              <Divider sx={{ my: 1 }} />
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>Calling Hours</Typography>
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField label="Start Time" type="time" fullWidth value={campaign.callingHours.start} onChange={(e) => updateHours('start', e.target.value)} InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField label="End Time" type="time" fullWidth value={campaign.callingHours.end} onChange={(e) => updateHours('end', e.target.value)} InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField label="Timezone" fullWidth value={campaign.callingHours.timezone} onChange={(e) => updateHours('timezone', e.target.value)} placeholder="Asia/Kolkata" />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={<Switch checked={campaign.recordCalls} onChange={(e) => update('recordCalls', e.target.checked)} />}
                label="Record Calls (requires S3 configuration)"
              />
            </Grid>
          </Grid>
        )}

        {/* Step 6: Review */}
        {step === 6 && (
          <Box>
            <Typography variant="h6" fontWeight={600} gutterBottom>Review & Create</Typography>
            <Alert severity="info" sx={{ mb: 3 }}>
              Review your campaign configuration before creating. You can edit it after creation.
            </Alert>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>Campaign</Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Typography variant="body2"><b>Name:</b> {campaign.name}</Typography>
                    <Typography variant="body2"><b>Objective:</b> {campaign.objective || '—'}</Typography>
                    <Typography variant="body2"><b>Agent:</b> {campaign.agentName}</Typography>
                  </Box>
                </Paper>
              </Grid>
              <Grid item xs={12} md={6}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>Contacts</Typography>
                  {preview ? (
                    <Box>
                      <Typography variant="body2"><b>Valid contacts to import:</b> {preview.validCount}</Typography>
                      <Typography variant="body2"><b>Invalid:</b> {preview.invalidCount}</Typography>
                      <Typography variant="body2"><b>Duplicates:</b> {preview.duplicateCount}</Typography>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary">No file uploaded</Typography>
                  )}
                </Paper>
              </Grid>
              <Grid item xs={12} md={6}>
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>Calling Config</Typography>
                  <Typography variant="body2"><b>Country:</b> {campaign.countryCode}</Typography>
                  <Typography variant="body2"><b>Concurrency:</b> {campaign.concurrency}</Typography>
                  <Typography variant="body2"><b>Max Retries:</b> {campaign.maxRetries}</Typography>
                  <Typography variant="body2"><b>Hours:</b> {campaign.callingHours.start} – {campaign.callingHours.end} ({campaign.callingHours.timezone})</Typography>
                </Paper>
              </Grid>
            </Grid>
          </Box>
        )}
      </Paper>

      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Button onClick={() => setStep((s) => s - 1)} disabled={step === 0} startIcon={<ArrowBack />}>
          Back
        </Button>
        <Button
          variant="contained"
          onClick={handleNext}
          disabled={!canNext() || creating || importing || previewing}
          endIcon={step === STEPS.length - 1 ? <Check /> : <ArrowForward />}
        >
          {creating || importing ? <CircularProgress size={18} sx={{ mr: 1 }} color="inherit" /> : null}
          {step === STEPS.length - 1 ? 'Create Campaign' : step === 1 && file && !preview ? 'Preview' : 'Next'}
        </Button>
      </Box>
    </Box>
  );
}

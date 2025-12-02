
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Header } from './components/Header';
import { ImageUploader } from './components/ImageUploader';
import { PromptInput } from './components/PromptInput';
import { ImageDisplay } from './components/ImageDisplay';
import { IconButton } from './components/IconButton';
import { generateMultipleDesigns } from './services/geminiService';
import { fileToDataUrl, getMimeTypeFromDataUrl } from './utils/fileUtils';
import { AdvancedOptions } from './components/AdvancedOptions';
import { ImageModal } from './components/ImageModal';
import { ProjectManager } from './components/ProjectManager';
import { Project, Design } from './types';

const App: React.FC = () => {
    const [projects, setProjects] = useState<Record<string, Project>>({});
    const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [modalImageUrl, setModalImageUrl] = useState<string | null>(null);

    useEffect(() => {
        try {
            const savedData = localStorage.getItem('architectural-projects');
            if (savedData) {
                const { projects, currentProjectId } = JSON.parse(savedData);
                setProjects(projects || {});
                setCurrentProjectId(currentProjectId || null);
            }
        } catch (e) {
            console.error("Failed to load projects from localStorage", e);
        }
    }, []);

    useEffect(() => {
        try {
            const dataToSave = { projects, currentProjectId };
            localStorage.setItem('architectural-projects', JSON.stringify(dataToSave));
        } catch (e) {
            console.error("Failed to save projects to localStorage", e);
        }
    }, [projects, currentProjectId]);

    const currentProject = useMemo(() => {
        return currentProjectId ? projects[currentProjectId] : null;
    }, [projects, currentProjectId]);

    const updateCurrentProject = (updates: Partial<Project>) => {
        if (currentProjectId) {
            setProjects(prev => ({
                ...prev,
                [currentProjectId]: { ...prev[currentProjectId], ...updates },
            }));
        }
    };

    const handleCreateProject = () => {
        // Using a default name instead of a prompt, as prompts can be unreliable in some environments.
        const projectName = `Project ${Object.keys(projects).length + 1}`;
        const newProjectId = `proj_${Date.now()}`;
        const newProject: Project = {
            id: newProjectId,
            name: projectName,
            createdAt: new Date().toISOString(),
            originalImage: null,
            prompt: '',
            style: 'Default',
            degreeOfChange: 50,
            generatedDesigns: [],
        };
        setProjects(prev => ({ ...prev, [newProjectId]: newProject }));
        setCurrentProjectId(newProjectId);
        setError(null);
    };

    const handleImageUpload = useCallback(async (file: File) => {
        if (!currentProject) {
            alert("Please create a project first before uploading an image.");
            return;
        }
        const dataUrl = await fileToDataUrl(file);
        updateCurrentProject({ originalImage: dataUrl, generatedDesigns: [] });
    }, [currentProject]);

    const handleGenerate = async () => {
        if (!currentProject || !currentProject.originalImage) {
            setError('Please create a project and upload an image.');
            return;
        }
        if (!currentProject.prompt && currentProject.style === 'Default') {
            setError('Please provide a design prompt or select a style.');
            return;
        }

        setIsLoading(true);
        setError(null);
        updateCurrentProject({ generatedDesigns: [] });

        try {
            const mimeType = getMimeTypeFromDataUrl(currentProject.originalImage);
            const base64Image = currentProject.originalImage.split(',')[1];

            if (!mimeType) throw new Error("Could not determine image mime type.");

            const generatedBase64Array = await generateMultipleDesigns(
                base64Image,
                mimeType,
                currentProject.prompt,
                currentProject.style,
                currentProject.degreeOfChange,
                6
            );

            const newDesigns: Design[] = generatedBase64Array.map(base64 => ({
                id: `design_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                url: `data:${mimeType};base64,${base64}`
            }));

            updateCurrentProject({ generatedDesigns: newDesigns });
        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? err.message : 'An unknown error occurred.');
        } finally {
            setIsLoading(false);
        }
    };

    const isGenerateDisabled = !currentProject?.originalImage || (!currentProject.prompt && currentProject.style === 'Default') || isLoading;

    return (
        <div className="min-h-screen bg-brand-primary text-brand-text font-sans flex flex-col">
            <Header />
            <main className="flex-grow container mx-auto p-4 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-4 bg-brand-secondary p-6 rounded-lg shadow-lg flex flex-col space-y-6 h-fit">
                    <h2 className="text-2xl font-bold text-gray-100 border-b border-brand-accent pb-3">Design Controls</h2>

                    <ProjectManager 
                        projects={projects}
                        currentProjectId={currentProjectId}
                        onCreateProject={handleCreateProject}
                        onSelectProject={setCurrentProjectId}
                    />
                    
                    <ImageUploader onImageUpload={handleImageUpload} imageUrl={currentProject?.originalImage || null} />

                    <PromptInput 
                        value={currentProject?.prompt || ''} 
                        onChange={(e) => updateCurrentProject({ prompt: e.target.value })} 
                        isStyleSelected={currentProject?.style !== 'Default'} 
                    />

                    <AdvancedOptions
                        style={currentProject?.style || 'Default'}
                        onStyleChange={(style) => updateCurrentProject({ style })}
                        degreeOfChange={currentProject?.degreeOfChange || 50}
                        onDegreeOfChange={(degree) => updateCurrentProject({ degreeOfChange: degree })}
                    />
                    
                    <div className="flex flex-col sm:flex-row gap-4">
                        <IconButton
                            text={isLoading ? 'Generating (x6)...' : 'Generate Designs'}
                            onClick={handleGenerate}
                            disabled={isGenerateDisabled || !currentProject}
                            icon={
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                    <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v1h-2V4H7v1H5V4zM5 7h10v9a2 2 0 01-2 2H7a2 2 0 01-2-2V7zm2 2a1 1 0 00-1 1v4a1 1 0 001 1h6a1 1 0 001-1V10a1 1 0 00-1-1H7z" />
                                </svg>
                            }
                            className="w-full bg-brand-highlight hover:bg-blue-600"
                        />
                    </div>

                     {error && (
                        <div className="bg-red-900/50 border border-red-500 text-red-300 p-3 rounded-md text-sm">
                            <p className="font-semibold">Error</p>
                            <p>{error}</p>
                        </div>
                    )}
                </div>
                
                <div className="lg:col-span-8">
                   <ImageDisplay 
                        originalImageUrl={currentProject?.originalImage || null} 
                        generatedDesigns={currentProject?.generatedDesigns || []}
                        isLoading={isLoading}
                        onImageDoubleClick={setModalImageUrl}
                    />
                </div>
            </main>
            {modalImageUrl && (
                <ImageModal imageUrl={modalImageUrl} onClose={() => setModalImageUrl(null)} />
            )}
        </div>
    );
};

export default App;
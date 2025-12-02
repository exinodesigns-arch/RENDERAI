
export interface Design {
  id: string;
  url: string; // data URL
}

export interface Project {
  id: string;
  name: string;
  originalImage: string | null; // data URL
  prompt: string;
  style: string;
  degreeOfChange: number;
  generatedDesigns: Design[];
  createdAt: string; // ISO string
}
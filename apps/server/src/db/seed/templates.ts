import "dotenv/config";
import { db } from "..";
import { template } from "../schema";

const defaultTemplates = [
  // Resume Templates
  {
    id: "modern-resume",
    name: "Modern Resume",
    description: "A clean, modern resume template perfect for tech professionals",
    type: "resume" as const,
    category: "modern",
    isPremium: false,
    previewImage: "/templates/modern-resume-preview.jpg",
    configSchema: {
      colors: {
        primary: "#3B82F6",
        secondary: "#64748B",
        accent: "#10B981"
      },
      fonts: {
        heading: "Inter",
        body: "Inter"
      }
    }
  },
  {
    id: "classic-resume",
    name: "Classic Resume",
    description: "A traditional, professional resume template",
    type: "resume" as const,
    category: "classic",
    isPremium: false,
    previewImage: "/templates/classic-resume-preview.jpg",
    configSchema: {
      colors: {
        primary: "#1F2937",
        secondary: "#6B7280",
        accent: "#374151"
      },
      fonts: {
        heading: "Times New Roman",
        body: "Times New Roman"
      }
    }
  },
  {
    id: "creative-resume",
    name: "Creative Resume",
    description: "A bold, creative resume template for designers and creatives",
    type: "resume" as const,
    category: "creative",
    isPremium: true,
    previewImage: "/templates/creative-resume-preview.jpg",
    configSchema: {
      colors: {
        primary: "#8B5CF6",
        secondary: "#EC4899",
        accent: "#F59E0B"
      },
      fonts: {
        heading: "Poppins",
        body: "Poppins"
      }
    }
  },
  
  // Portfolio Templates
  {
    id: "minimal-portfolio",
    name: "Minimal Portfolio",
    description: "A clean, minimal portfolio template",
    type: "portfolio" as const,
    category: "minimal",
    isPremium: false,
    previewImage: "/templates/minimal-portfolio-preview.jpg",
    configSchema: {
      layout: "single-page",
      colors: {
        primary: "#000000",
        secondary: "#666666",
        background: "#FFFFFF"
      },
      fonts: {
        heading: "Inter",
        body: "Inter"
      }
    }
  },
  {
    id: "developer-portfolio",
    name: "Developer Portfolio",
    description: "A tech-focused portfolio template for developers",
    type: "portfolio" as const,
    category: "tech",
    isPremium: true,
    previewImage: "/templates/developer-portfolio-preview.jpg",
    configSchema: {
      layout: "multi-page",
      colors: {
        primary: "#2563EB",
        secondary: "#1E40AF",
        background: "#F8FAFC"
      },
      fonts: {
        heading: "JetBrains Mono",
        body: "Inter"
      }
    }
  }
];

export async function seedTemplates() {
  try {
    console.log("Seeding templates...");
    
    for (const templateData of defaultTemplates) {
      await db
        .insert(template)
        .values(templateData)
        .onConflictDoUpdate({
          target: template.id,
          set: {
            name: templateData.name,
            description: templateData.description,
            configSchema: templateData.configSchema,
            updatedAt: new Date(),
          }
        });
    }
    
    console.log(`Successfully seeded ${defaultTemplates.length} templates`);
  } catch (error) {
    console.error("Error seeding templates:", error);
    throw error;
  }
}

// Run the seed function if this file is executed directly
if (require.main === module) {
  seedTemplates()
    .then(() => {
      console.log("Template seeding completed");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Template seeding failed:", error);
      process.exit(1);
    });
}

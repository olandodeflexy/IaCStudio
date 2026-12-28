package importer

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const (
	awsBucket = `resource "aws_s3_bucket" "logs" {
  bucket = "example-logs"
}
`
	googleBucket = `resource "google_storage_bucket" "logs" {
  name = "example-logs"
}
`
)

// scanFiles writes the files into a new folder and scans it.
func scanFiles(t *testing.T, files map[string]string) *DetectedProject {
	t.Helper()
	dir := t.TempDir()
	for name, content := range files {
		path := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatalf("create folder for %s: %v", name, err)
		}
		if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
			t.Fatalf("write %s: %v", name, err)
		}
	}
	project, err := ScanProject(dir)
	if err != nil {
		t.Fatalf("scan: %v", err)
	}
	return project
}

func TestScanProjectReadsAWSRegion(t *testing.T) {
	tests := []struct {
		name  string
		files map[string]string
		want  string
	}{
		{
			name:  "written in the provider block",
			files: map[string]string{"main.tf": `provider "aws" { region = "eu-west-1" }` + "\n" + awsBucket},
			want:  "eu-west-1",
		},
		{
			name: "default of a variable in another file",
			files: map[string]string{
				"main.tf":      `provider "aws" { region = var.aws_region }` + "\n" + awsBucket,
				"variables.tf": `variable "aws_region" { default = "ap-southeast-2" }`,
			},
			want: "ap-southeast-2",
		},
		{
			name: "terraform.tfvars wins over the default",
			files: map[string]string{
				"main.tf":          `provider "aws" { region = var.region }` + "\n" + awsBucket,
				"variables.tf":     `variable "region" { default = "us-east-1" }`,
				"terraform.tfvars": `region = "eu-central-1"`,
			},
			want: "eu-central-1",
		},
		{
			name: "auto.tfvars wins over terraform.tfvars",
			files: map[string]string{
				"main.tf":               `provider "aws" { region = var.region }` + "\n" + awsBucket,
				"variables.tf":          `variable "region" { type = string }`,
				"terraform.tfvars":      `region = "eu-central-1"`,
				"live.auto.tfvars.json": `{"region": "eu-north-1"}`,
			},
			want: "eu-north-1",
		},
		{
			name: "local value",
			files: map[string]string{
				"main.tf":   `provider "aws" { region = local.region }` + "\n" + awsBucket,
				"locals.tf": `locals { region = "af-south-1" }`,
			},
			want: "af-south-1",
		},
		{
			name: "aliased provider blocks don't count",
			files: map[string]string{
				"main.tf": `provider "aws" {
  alias  = "certificates"
  region = "us-east-1"
}
provider "aws" { region = "eu-west-3" }
` + awsBucket,
			},
			want: "eu-west-3",
		},
		{
			name: "the block nearest to the imported folder wins",
			files: map[string]string{
				"main.tf":           `provider "aws" { region = "eu-west-1" }` + "\n" + awsBucket,
				"bootstrap/main.tf": `provider "aws" { region = "us-east-1" }`,
			},
			want: "eu-west-1",
		},
		{
			name: "environments that agree",
			files: map[string]string{
				"environments/dev/main.tf":  `provider "aws" { region = "eu-west-1" }` + "\n" + awsBucket,
				"environments/prod/main.tf": `provider "aws" { region = "eu-west-1" }`,
			},
			want: "eu-west-1",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			project := scanFiles(t, tt.files)
			if project.Region != tt.want {
				t.Errorf("region = %q, want %q", project.Region, tt.want)
			}
			if len(project.Warnings) != 0 {
				t.Errorf("unexpected warnings: %v", project.Warnings)
			}
			if !strings.Contains(project.Summary, tt.want) {
				t.Errorf("summary %q doesn't show the region", project.Summary)
			}
		})
	}
}

// A wrong region is worse than none: nothing may be guessed.
func TestScanProjectWarnsWhenAWSRegionIsUnclear(t *testing.T) {
	tests := []struct {
		name  string
		files map[string]string
	}{
		{
			name:  "no provider block",
			files: map[string]string{"main.tf": awsBucket},
		},
		{
			name:  "provider block without a region",
			files: map[string]string{"main.tf": `provider "aws" { profile = "dev" }` + "\n" + awsBucket},
		},
		{
			name: "variable without a value",
			files: map[string]string{
				"main.tf": `provider "aws" { region = var.region }
variable "region" { type = string }
` + awsBucket,
			},
		},
		{
			name: "looked up while Terraform runs",
			files: map[string]string{
				"main.tf": `provider "aws" { region = data.aws_region.current.name }` + "\n" + awsBucket,
			},
		},
		{
			name:  "placeholder instead of a region",
			files: map[string]string{"main.tf": `provider "aws" { region = "<YOUR_REGION>" }` + "\n" + awsBucket},
		},
		{
			name: "environments that differ",
			files: map[string]string{
				"environments/dev/main.tf":  `provider "aws" { region = "eu-west-1" }` + "\n" + awsBucket,
				"environments/prod/main.tf": `provider "aws" { region = "us-west-2" }`,
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			project := scanFiles(t, tt.files)
			if project.Region != "" {
				t.Errorf("region = %q, want none", project.Region)
			}
			if len(project.Warnings) != 1 || !strings.Contains(project.Warnings[0], "us-east-1") {
				t.Errorf("warnings = %q, want one that names the default region", project.Warnings)
			}
		})
	}
}

func TestScanProjectReadsGoogleSettings(t *testing.T) {
	project := scanFiles(t, map[string]string{
		"main.tf": `provider "google" {
  project = var.project
  region  = "europe-west1"
}
variable "project" { default = "example-shop-dev" }
` + googleBucket,
	})

	if project.Region != "europe-west1" || project.ProjectID != "example-shop-dev" {
		t.Errorf("region = %q, project = %q, want europe-west1 and example-shop-dev", project.Region, project.ProjectID)
	}
	if len(project.Warnings) != 0 {
		t.Errorf("unexpected warnings: %v", project.Warnings)
	}
}

func TestScanProjectWarnsWhenGoogleSettingsAreMissing(t *testing.T) {
	project := scanFiles(t, map[string]string{"main.tf": googleBucket})

	warnings := strings.Join(project.Warnings, "\n")
	for _, want := range []string{"us-central1", "project_id"} {
		if !strings.Contains(warnings, want) {
			t.Errorf("warnings %q don't mention %s", project.Warnings, want)
		}
	}
}

func TestScanProjectWarnsAboutSeveralProviders(t *testing.T) {
	project := scanFiles(t, map[string]string{
		"main.tf": `provider "aws" { region = "eu-west-1" }
provider "google" { region = "europe-west1" }
` + awsBucket + googleBucket,
	})

	if project.Region != "eu-west-1" {
		t.Errorf("region = %q, want the AWS region", project.Region)
	}
	if len(project.Warnings) != 1 || !strings.Contains(project.Warnings[0], "more than one") {
		t.Errorf("warnings = %q, want one about several providers", project.Warnings)
	}
}

func TestScanProjectHasNoRegionForAzure(t *testing.T) {
	project := scanFiles(t, map[string]string{
		"main.tf": `provider "azurerm" {
  features {}
}
resource "azurerm_resource_group" "main" {
  name     = "example"
  location = "westeurope"
}
`,
	})

	if project.Region != "" || len(project.Warnings) != 0 {
		t.Errorf("region = %q, warnings = %q, want neither: Azure sets the location on each resource", project.Region, project.Warnings)
	}
}

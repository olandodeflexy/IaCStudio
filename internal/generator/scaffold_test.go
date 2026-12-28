package generator

import (
	"os"
	"path/filepath"
	"testing"
)

// The files of a project created without settings must stay as they were.
func TestHCLGenerator_WriteScaffoldForEachProvider(t *testing.T) {
	const environment = `variable "environment" {
  description = "Environment name"
  type        = string
  default     = "dev"
}
`
	awsBlock := "# terraform project managed by IaC Studio\n\nprovider \"aws\" {\n  region = var.region\n}\n"
	googleBlock := "# terraform project managed by IaC Studio\n\nprovider \"google\" {\n  project = var.project_id\n  region  = var.region\n}\n"

	tests := []struct {
		name      string
		opts      ScaffoldOptions
		main      string
		variables string
	}{
		{
			name: "no settings",
			main: awsBlock,
			variables: `variable "region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

` + environment,
		},
		{
			name: "aws region",
			opts: ScaffoldOptions{Provider: "aws", Region: "eu-west-1"},
			main: awsBlock,
			variables: `variable "region" {
  description = "AWS region"
  type        = string
  default     = "eu-west-1"
}

` + environment,
		},
		{
			name: "google region and project",
			opts: ScaffoldOptions{Provider: "google", Region: "europe-west1", ProjectID: "example-shop-dev"},
			main: googleBlock,
			variables: `variable "project_id" {
  description = "Google Cloud project ID"
  type        = string
  default     = "example-shop-dev"
}

variable "region" {
  description = "Google Cloud region"
  type        = string
  default     = "europe-west1"
}

` + environment,
		},
		{
			name: "google without a known project has to be asked for it",
			opts: ScaffoldOptions{Provider: "google"},
			main: googleBlock,
			variables: `variable "project_id" {
  description = "Google Cloud project ID"
  type        = string
}

variable "region" {
  description = "Google Cloud region"
  type        = string
  default     = "us-central1"
}

` + environment,
		},
		{
			name:      "azure sets the location on each resource",
			opts:      ScaffoldOptions{Provider: "azurerm"},
			main:      "# terraform project managed by IaC Studio\n\nprovider \"azurerm\" {\n  features {}\n}\n",
			variables: environment,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dir := t.TempDir()
			gen := &HCLGenerator{tool: "terraform"}
			if err := gen.WriteScaffold(dir, tt.opts); err != nil {
				t.Fatalf("write scaffold: %v", err)
			}
			for name, want := range map[string]string{"main.tf": tt.main, "variables.tf": tt.variables} {
				got, err := os.ReadFile(filepath.Join(dir, name))
				if err != nil {
					t.Fatalf("read %s: %v", name, err)
				}
				if string(got) != want {
					t.Errorf("%s:\n%s\nwant:\n%s", name, got, want)
				}
			}
		})
	}
}

func TestScaffoldOptionsValidate(t *testing.T) {
	valid := []ScaffoldOptions{
		{},
		{Region: "us-gov-west-1"},
		{Region: "ap-southeast-2"},
		{Region: "northamerica-northeast1", ProjectID: "example-shop-dev"},
		{ProjectID: "example.com:shop-dev"},
	}
	for _, opts := range valid {
		if err := opts.Validate(); err != nil {
			t.Errorf("%+v refused: %v", opts, err)
		}
	}

	invalid := []ScaffoldOptions{
		{Region: "YOUR_REGION"},
		{Region: "us-east-1\"\n}\nresource \"x\" \"y\" {"},
		{Region: "us-east-1\n"},
		{Region: "${var.region}"},
		{ProjectID: "my project"},
		{ProjectID: "shop\"\n"},
	}
	for _, opts := range invalid {
		if err := opts.Validate(); err == nil {
			t.Errorf("%+v accepted", opts)
		}
	}
}

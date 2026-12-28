package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func postJSON(t *testing.T, router http.Handler, path string, body map[string]string) *httptest.ResponseRecorder {
	t.Helper()
	encoded, err := json.Marshal(body)
	if err != nil {
		t.Fatalf("encode request: %v", err)
	}
	req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(string(encoded)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec
}

type importAnswer struct {
	Provider  string   `json:"provider"`
	Region    string   `json:"region"`
	ProjectID string   `json:"project_id"`
	Warnings  []string `json:"warnings"`
}

func importFolder(t *testing.T, router http.Handler, dir string) importAnswer {
	t.Helper()
	rec := postJSON(t, router, "/api/import", map[string]string{"path": dir})
	if rec.Code != http.StatusOK {
		t.Fatalf("import returned %d: %s", rec.Code, rec.Body)
	}
	var answer importAnswer
	if err := json.Unmarshal(rec.Body.Bytes(), &answer); err != nil {
		t.Fatalf("decode import answer: %v", err)
	}
	return answer
}

// Imports a project, creates the new project the way the web interface does,
// and reads the new project back. It has to point at the same place.
func TestImportedProjectStartsInItsOwnRegion(t *testing.T) {
	tests := []struct {
		name     string
		original string
		region   string
		project  string
	}{
		{
			name: "aws",
			original: `provider "aws" {
  region = "eu-west-1"
}
resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}
`,
			region: "eu-west-1",
		},
		{
			name: "google",
			original: `provider "google" {
  project = "example-shop-dev"
  region  = "europe-west1"
}
resource "google_storage_bucket" "logs" {
  name = "example-logs"
}
`,
			region:  "europe-west1",
			project: "example-shop-dev",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			projectsDir := canonicalTempDir(t)
			originalDir := canonicalTempDir(t)
			if err := os.WriteFile(filepath.Join(originalDir, "main.tf"), []byte(tt.original), 0o644); err != nil {
				t.Fatalf("write original project: %v", err)
			}
			useHome(t, originalDir) // only folders in the home and projects folders can be imported
			router := fullRouterForTest(t, projectsDir)

			found := importFolder(t, router, originalDir)
			rec := postJSON(t, router, "/api/projects", map[string]string{
				"name":       "imported",
				"tool":       "terraform",
				"provider":   found.Provider,
				"region":     found.Region,
				"project_id": found.ProjectID,
			})
			if rec.Code != http.StatusOK {
				t.Fatalf("create returned %d: %s", rec.Code, rec.Body)
			}

			main, err := os.ReadFile(filepath.Join(projectsDir, "imported", "main.tf"))
			if err != nil {
				t.Fatalf("read new main.tf: %v", err)
			}
			if want := `provider "` + tt.name + `"`; !strings.Contains(string(main), want) {
				t.Errorf("new main.tf has no %s block:\n%s", want, main)
			}
			variables, err := os.ReadFile(filepath.Join(projectsDir, "imported", "variables.tf"))
			if err != nil {
				t.Fatalf("read new variables.tf: %v", err)
			}
			for _, want := range []string{tt.region, tt.project} {
				if !strings.Contains(string(variables), want) {
					t.Errorf("new variables.tf doesn't mention %q:\n%s", want, variables)
				}
			}
			if strings.Contains(string(variables), "us-east-1") {
				t.Errorf("new variables.tf still says us-east-1:\n%s", variables)
			}
		})
	}
}

func TestCreateProjectWithoutSettingsKeepsTheDefaults(t *testing.T) {
	projectsDir := canonicalTempDir(t)
	router := fullRouterForTest(t, projectsDir)

	rec := postJSON(t, router, "/api/projects", map[string]string{"name": "demo", "tool": "terraform"})
	if rec.Code != http.StatusOK {
		t.Fatalf("create returned %d: %s", rec.Code, rec.Body)
	}
	variables, err := os.ReadFile(filepath.Join(projectsDir, "demo", "variables.tf"))
	if err != nil {
		t.Fatalf("read variables.tf: %v", err)
	}
	if !strings.Contains(string(variables), `"us-east-1"`) {
		t.Errorf("variables.tf lost its default region:\n%s", variables)
	}
}

// The settings end up inside a .tf file, so nothing but plain names may pass.
func TestCreateProjectRefusesUnsafeSettings(t *testing.T) {
	for field, value := range map[string]string{
		"region":     "us-east-1\"\n}\nresource \"null_resource\" \"extra\" {",
		"project_id": "shop\" extra = \"",
	} {
		t.Run(field, func(t *testing.T) {
			projectsDir := canonicalTempDir(t)
			router := fullRouterForTest(t, projectsDir)

			rec := postJSON(t, router, "/api/projects", map[string]string{
				"name": "demo", "tool": "terraform", "provider": "google", field: value,
			})
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("create returned %d, want 400: %s", rec.Code, rec.Body)
			}
			if _, err := os.Stat(filepath.Join(projectsDir, "demo")); !os.IsNotExist(err) {
				t.Errorf("a refused request left a project folder behind (err = %v)", err)
			}
		})
	}
}

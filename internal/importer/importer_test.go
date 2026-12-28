package importer

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

// writeFiles creates the given files (path relative to dir -> content).
func writeFiles(t *testing.T, dir string, files map[string]string) {
	t.Helper()
	for name, content := range files {
		path := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatalf("create folder for %s: %v", name, err)
		}
		if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
			t.Fatalf("write %s: %v", name, err)
		}
	}
}

// The web interface calls .map and .length on these lists. A nil slice is
// encoded as null, and that used to blank the whole page.
func TestBrowseDirEncodesEmptyFolderAsEmptyList(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)

	entries, err := BrowseDir(home)
	if err != nil {
		t.Fatalf("browse: %v", err)
	}
	encoded, err := json.Marshal(entries)
	if err != nil {
		t.Fatalf("encode entries: %v", err)
	}
	if string(encoded) != "[]" {
		t.Fatalf("empty folder encoded as %s, want []", encoded)
	}
}

func TestScanProjectAlwaysEncodesLists(t *testing.T) {
	tests := []struct {
		name  string
		files map[string]string
	}{
		{name: "empty folder"},
		{
			name: "terraform project without links",
			files: map[string]string{
				"main.tf": "resource \"aws_s3_bucket\" \"logs\" {\n  bucket = \"example-logs\"\n}\n",
			},
		},
		{
			name: "ansible project",
			files: map[string]string{
				"site.yml": "- hosts: all\n  tasks:\n    - name: install nginx\n      apt:\n        name: nginx\n",
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dir := t.TempDir()
			writeFiles(t, dir, tt.files)

			project, err := ScanProject(dir)
			if err != nil {
				t.Fatalf("scan: %v", err)
			}
			encoded, err := json.Marshal(project)
			if err != nil {
				t.Fatalf("encode project: %v", err)
			}
			var fields map[string]json.RawMessage
			if err := json.Unmarshal(encoded, &fields); err != nil {
				t.Fatalf("decode project: %v", err)
			}
			for _, list := range []string{"files", "resources", "edges"} {
				if got := string(fields[list]); len(got) == 0 || got[0] != '[' {
					t.Errorf("%s encoded as %q, want a list", list, got)
				}
			}
		})
	}
}

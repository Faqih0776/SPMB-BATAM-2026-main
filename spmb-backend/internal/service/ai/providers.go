package ai

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// AnalysisResult is the standardized output from any AI provider.
// It contains the raw extracted text from the document.
type AnalysisResult struct {
	ExtractedText string
	Provider      string
	Model         string
}

// AIProvider defines the common interface for any AI vision provider.
// This allows the system to be flexible and switch between providers easily.
type AIProvider interface {
	AnalyzeDocument(ctx context.Context, imageBytes []byte, prompt string) (*AnalysisResult, error)
}

// ProviderConfig holds the necessary configuration to initialize any supported AI provider.
type ProviderConfig struct {
	ProviderName  string // "google", "openai", "ollama"
	Model         string // e.g., "gemini-1.5-pro-latest", "gpt-4o", "llava"
	APIKey        string // For cloud providers like Google and OpenAI
	OllamaBaseURL string // Specific to Ollama, e.g., "http://localhost:11434"
}

// NewAIProvider acts as a factory function to create a specific AI provider instance
// based on the provided configuration.
func NewAIProvider(config ProviderConfig) (AIProvider, error) {
	switch strings.ToLower(config.ProviderName) {
	case "google", "gemini":
		return &GoogleGeminiProvider{
			apiKey: config.APIKey,
			model:  config.Model,
		}, nil
	case "openai", "gpt":
		return &OpenAIProvider{
			apiKey: config.APIKey,
			model:  config.Model,
		}, nil
	case "grok":
		return &GrokProvider{
			apiKey: config.APIKey,
			model:  config.Model,
		}, nil
	case "anthropic", "claude":
		return &AnthropicProvider{
			apiKey: config.APIKey,
			model:  config.Model,
		}, nil
	case "ollama":
		if config.OllamaBaseURL == "" {
			return nil, fmt.Errorf("Ollama provider requires a base URL")
		}
		return &OllamaProvider{
			baseURL: config.OllamaBaseURL,
			model:   config.Model,
		}, nil
	default:
		return nil, fmt.Errorf("unsupported AI provider: %s", config.ProviderName)
	}
}

// --- Google Gemini Provider ---

// GoogleGeminiProvider implements the AIProvider interface for Google's Gemini models.
type GoogleGeminiProvider struct {
	apiKey string
	model  string
}

type geminiRequest struct {
	Contents []struct {
		Parts []interface{} `json:"parts"`
	} `json:"contents"`
}

type geminiResponse struct {
	Candidates []struct {
		Content struct {
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
}

func (p *GoogleGeminiProvider) AnalyzeDocument(ctx context.Context, imageBytes []byte, prompt string) (*AnalysisResult, error) {
	if p.apiKey == "" {
		return nil, fmt.Errorf("Google Gemini API key is not configured")
	}

	encodedImage := base64.StdEncoding.EncodeToString(imageBytes)

	payload := geminiRequest{
		Contents: []struct {
			Parts []interface{} `json:"parts"`
		}{
			{
				Parts: []interface{}{
					map[string]string{"text": prompt},
					map[string]interface{}{
						"inline_data": map[string]string{
							"mime_type": "image/jpeg",
							"data":      encodedImage,
						},
					},
				},
			},
		},
	}

	apiURL := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s", p.model, p.apiKey)

	body, err := doRequest(ctx, apiURL, http.MethodPost, payload, nil)
	if err != nil {
		return nil, fmt.Errorf("gemini request failed: %w", err)
	}

	var resp geminiResponse
	if err := json.Unmarshal(body, &resp); err != nil {
		return nil, fmt.Errorf("failed to parse gemini response: %w. Body: %s", err, string(body))
	}

	if len(resp.Candidates) > 0 && len(resp.Candidates[0].Content.Parts) > 0 {
		return &AnalysisResult{
			ExtractedText: resp.Candidates[0].Content.Parts[0].Text,
			Provider:      "Google Gemini",
			Model:         p.model,
		}, nil
	}

	return nil, fmt.Errorf("no content found in gemini response. Body: %s", string(body))
}

// --- OpenAI Provider ---

// OpenAIProvider implements the AIProvider interface for OpenAI's models like GPT-4o.
type OpenAIProvider struct {
	apiKey string
	model  string
}

type openAIRequest struct {
	Model    string `json:"model"`
	Messages []struct {
		Role    string        `json:"role"`
		Content []interface{} `json:"content"`
	} `json:"messages"`
	MaxTokens int `json:"max_tokens"`
}

type openAIResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
}

func (p *OpenAIProvider) AnalyzeDocument(ctx context.Context, imageBytes []byte, prompt string) (*AnalysisResult, error) {
	if p.apiKey == "" {
		return nil, fmt.Errorf("OpenAI API key is not configured")
	}

	encodedImage := base64.StdEncoding.EncodeToString(imageBytes)
	imageURL := fmt.Sprintf("data:image/jpeg;base64,%s", encodedImage)

	payload := openAIRequest{
		Model: p.model,
		Messages: []struct {
			Role    string        `json:"role"`
			Content []interface{} `json:"content"`
		}{
			{
				Role: "user",
				Content: []interface{}{
					map[string]string{"type": "text", "text": prompt},
					map[string]interface{}{
						"type": "image_url",
						"image_url": map[string]string{
							"url": imageURL,
						},
					},
				},
			},
		},
		MaxTokens: 3000,
	}

	headers := map[string]string{
		"Authorization": fmt.Sprintf("Bearer %s", p.apiKey),
	}

	body, err := doRequest(ctx, "https://api.openai.com/v1/chat/completions", http.MethodPost, payload, headers)
	if err != nil {
		return nil, fmt.Errorf("openai request failed: %w", err)
	}

	var resp openAIResponse
	if err := json.Unmarshal(body, &resp); err != nil {
		return nil, fmt.Errorf("failed to parse openai response: %w. Body: %s", err, string(body))
	}

	if len(resp.Choices) > 0 {
		return &AnalysisResult{
			ExtractedText: resp.Choices[0].Message.Content,
			Provider:      "OpenAI",
			Model:         p.model,
		}, nil
	}

	return nil, fmt.Errorf("no content found in openai response. Body: %s", string(body))
}

// --- Ollama Provider ---

// OllamaProvider implements the AIProvider interface for local Ollama models.
type OllamaProvider struct {
	baseURL string
	model   string
}

type ollamaRequest struct {
	Model  string   `json:"model"`
	Prompt string   `json:"prompt"`
	Images []string `json:"images"`
	Stream bool     `json:"stream"`
}

type ollamaResponse struct {
	Response string `json:"response"`
}

func (p *OllamaProvider) AnalyzeDocument(ctx context.Context, imageBytes []byte, prompt string) (*AnalysisResult, error) {
	encodedImage := base64.StdEncoding.EncodeToString(imageBytes)

	payload := ollamaRequest{
		Model:  p.model,
		Prompt: prompt,
		Images: []string{encodedImage},
		Stream: false,
	}

	apiURL := fmt.Sprintf("%s/api/generate", strings.TrimSuffix(p.baseURL, "/"))

	body, err := doRequest(ctx, apiURL, http.MethodPost, payload, nil)
	if err != nil {
		return nil, fmt.Errorf("ollama request failed: %w", err)
	}

	var resp ollamaResponse
	if err := json.Unmarshal(body, &resp); err != nil {
		return nil, fmt.Errorf("failed to parse ollama response: %w. Body: %s", err, string(body))
	}

	return &AnalysisResult{
		ExtractedText: resp.Response,
		Provider:      "Ollama",
		Model:         p.model,
	}, nil
}

// --- Grok Provider ---

// GrokProvider implements the AIProvider interface for Grok (X.AI) models.
type GrokProvider struct {
	apiKey string
	model  string
}

type grokRequest struct {
	Model    string `json:"model"`
	Messages []struct {
		Role    string        `json:"role"`
		Content []interface{} `json:"content"`
	} `json:"messages"`
	MaxTokens int `json:"max_tokens"`
}

type grokResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
}

func (p *GrokProvider) AnalyzeDocument(ctx context.Context, imageBytes []byte, prompt string) (*AnalysisResult, error) {
	if p.apiKey == "" {
		return nil, fmt.Errorf("Grok API key is not configured")
	}

	encodedImage := base64.StdEncoding.EncodeToString(imageBytes)
	imageURL := fmt.Sprintf("data:image/jpeg;base64,%s", encodedImage)

	payload := grokRequest{
		Model: p.model,
		Messages: []struct {
			Role    string        `json:"role"`
			Content []interface{} `json:"content"`
		}{
			{
				Role: "user",
				Content: []interface{}{
					map[string]string{"type": "text", "text": prompt},
					map[string]interface{}{
						"type": "image_url",
						"image_url": map[string]string{
							"url": imageURL,
						},
					},
				},
			},
		},
		MaxTokens: 3000,
	}

	headers := map[string]string{
		"Authorization": fmt.Sprintf("Bearer %s", p.apiKey),
	}

	body, err := doRequest(ctx, "https://api.x.ai/v1/chat/completions", http.MethodPost, payload, headers)
	if err != nil {
		return nil, fmt.Errorf("grok request failed: %w", err)
	}

	var resp grokResponse
	if err := json.Unmarshal(body, &resp); err != nil {
		return nil, fmt.Errorf("failed to parse grok response: %w. Body: %s", err, string(body))
	}

	if len(resp.Choices) > 0 {
		return &AnalysisResult{
			ExtractedText: resp.Choices[0].Message.Content,
			Provider:      "Grok",
			Model:         p.model,
		}, nil
	}

	return nil, fmt.Errorf("no content found in grok response. Body: %s", string(body))
}

// --- Anthropic Claude Provider ---

// AnthropicProvider implements the AIProvider interface for Anthropic's Claude models.
type AnthropicProvider struct {
	apiKey string
	model  string
}

type anthropicRequest struct {
	Model     string `json:"model"`
	MaxTokens int    `json:"max_tokens"`
	Messages  []struct {
		Role    string        `json:"role"`
		Content []interface{} `json:"content"`
	} `json:"messages"`
}

type anthropicResponse struct {
	Content []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	} `json:"content"`
}

func (p *AnthropicProvider) AnalyzeDocument(ctx context.Context, imageBytes []byte, prompt string) (*AnalysisResult, error) {
	if p.apiKey == "" {
		return nil, fmt.Errorf("Anthropic API key is not configured")
	}

	encodedImage := base64.StdEncoding.EncodeToString(imageBytes)

	payload := anthropicRequest{
		Model:     p.model,
		MaxTokens: 3000,
		Messages: []struct {
			Role    string        `json:"role"`
			Content []interface{} `json:"content"`
		}{
			{
				Role: "user",
				Content: []interface{}{
					map[string]interface{}{
						"type": "image",
						"source": map[string]string{
							"type":      "base64",
							"media_type": "image/jpeg",
							"data":      encodedImage,
						},
					},
					map[string]string{"type": "text", "text": prompt},
				},
			},
		},
	}

	headers := map[string]string{
		"x-api-key": p.apiKey,
		"anthropic-version": "2023-06-01",
	}

	body, err := doRequest(ctx, "https://api.anthropic.com/v1/messages", http.MethodPost, payload, headers)
	if err != nil {
		return nil, fmt.Errorf("anthropic request failed: %w", err)
	}

	var resp anthropicResponse
	if err := json.Unmarshal(body, &resp); err != nil {
		return nil, fmt.Errorf("failed to parse anthropic response: %w. Body: %s", err, string(body))
	}

	if len(resp.Content) > 0 {
		for _, content := range resp.Content {
			if content.Type == "text" {
				return &AnalysisResult{
					ExtractedText: content.Text,
					Provider:      "Anthropic Claude",
					Model:         p.model,
				}, nil
			}
		}
	}

	return nil, fmt.Errorf("no content found in anthropic response. Body: %s", string(body))
}

// --- HTTP Helper ---

// doRequest is a generic helper function to execute HTTP requests and handle common errors.
func doRequest(ctx context.Context, url, method string, payload interface{}, headers map[string]string) ([]byte, error) {
	var bodyReader io.Reader
	if payload != nil {
		jsonBody, err := json.Marshal(payload)
		if err != nil {
			return nil, fmt.Errorf("failed to marshal request payload: %w", err)
		}
		bodyReader = bytes.NewBuffer(jsonBody)
	}

	req, err := http.NewRequestWithContext(ctx, method, url, bodyReader)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	for key, value := range headers {
		req.Header.Set(key, value)
	}

	client := &http.Client{Timeout: 60 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("http request failed: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read response body: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("API request failed with status %d: %s", resp.StatusCode, string(body))
	}

	return body, nil
}

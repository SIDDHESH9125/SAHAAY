import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Switch,
  Modal,
  Pressable,
} from "react-native";
import {
  useAudioRecorder,
  useAudioRecorderState,
  requestRecordingPermissionsAsync,
  RecordingPresets,
} from "expo-audio";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Mic,
  Square,
  Settings,
  Languages,
  Type,
  X,
  Plus,
  Minus,
} from "lucide-react-native";
import useUpload from "@/utils/useUpload";

export default function SpeechCaptionApp() {
  const insets = useSafeAreaInsets();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const [upload, { loading: uploadLoading }] = useUpload();

  // State
  const [isRecording, setIsRecording] = useState(false);
  const [captions, setCaptions] = useState([]);
  const [currentOriginal, setCurrentOriginal] = useState("");
  const [currentSimplified, setCurrentSimplified] = useState("");
  const [currentHindi, setCurrentHindi] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Settings
  const [fontSize, setFontSize] = useState(18);
  const [darkMode, setDarkMode] = useState(false);
  const [showHindi, setShowHindi] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);

  // Refs
  const scrollViewRef = useRef(null);
  const recordingIntervalRef = useRef(null);

  // Request permissions
  useEffect(() => {
    (async () => {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        Alert.alert(
          "Permission Required",
          "Microphone access is needed for speech recognition",
        );
      }
    })();
  }, []);

  // Auto-scroll to bottom when new captions are added
  useEffect(() => {
    if (autoScroll && scrollViewRef.current) {
      scrollViewRef.current.scrollToEnd({ animated: true });
    }
  }, [captions, autoScroll]);

  const processAudioChunk = useCallback(
    async (audioUri) => {
      try {
        setProcessing(true);

        // Upload audio file
        const uploadResult = await upload({
          reactNativeAsset: {
            uri: audioUri,
            type: "audio/m4a",
            name: "audio.m4a",
          },
        });

        if (uploadResult.error) {
          console.error("Upload error:", uploadResult.error);
          return;
        }

        // Send to speech-to-text API
        const response = await fetch("/api/speech-to-text", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            audioUrl: uploadResult.url,
            language: "en", // Support for English and Hindi
          }),
        });

        if (!response.ok) {
          throw new Error("Speech recognition failed");
        }

        const data = await response.json();

        if (data.text && data.text.trim()) {
          const originalText = data.text.trim();
          setCurrentOriginal(originalText);

          // Get simplified version
          const simplifyResponse = await fetch("/api/simplify-text", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              text: originalText,
            }),
          });

          if (simplifyResponse.ok) {
            const simplifyData = await simplifyResponse.json();
            const simplifiedText = simplifyData.simplified || originalText;
            setCurrentSimplified(simplifiedText);

            // Get Hindi translation if enabled
            if (showHindi) {
              const translateResponse = await fetch("/api/translate-text", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  text: simplifiedText,
                  targetLanguage: "hi", // Hindi
                }),
              });

              if (translateResponse.ok) {
                const translateData = await translateResponse.json();
                setCurrentHindi(translateData.translated || "");
              }
            }

            // Add to captions history
            const newCaption = {
              id: Date.now(),
              timestamp: new Date().toLocaleTimeString(),
              original: originalText,
              simplified: simplifiedText,
              hindi: showHindi ? currentHindi : "",
            };

            setCaptions((prev) => [...prev, newCaption]);
          }
        }
      } catch (error) {
        console.error("Error processing audio:", error);
      } finally {
        setProcessing(false);
      }
    },
    [upload, showHindi, currentHindi],
  );

  const startRecording = async () => {
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsRecording(true);
      setCaptions([]);
      setCurrentOriginal("");
      setCurrentSimplified("");
      setCurrentHindi("");

      // Process audio in chunks every 3 seconds for real-time captions
      recordingIntervalRef.current = setInterval(async () => {
        if (recorder.uri) {
          await processAudioChunk(recorder.uri);
        }
      }, 3000);
    } catch (error) {
      console.error("Error starting recording:", error);
      Alert.alert("Error", "Failed to start recording");
    }
  };

  const stopRecording = async () => {
    try {
      await recorder.stop();
      setIsRecording(false);

      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }

      // Process final audio chunk
      if (recorder.uri) {
        await processAudioChunk(recorder.uri);
      }
    } catch (error) {
      console.error("Error stopping recording:", error);
      Alert.alert("Error", "Failed to stop recording");
    }
  };

  const clearCaptions = () => {
    setCaptions([]);
    setCurrentOriginal("");
    setCurrentSimplified("");
    setCurrentHindi("");
  };

  const theme = {
    background: darkMode ? "#000000" : "#FFFFFF",
    surface: darkMode ? "#1C1C1E" : "#F2F2F7",
    text: darkMode ? "#FFFFFF" : "#000000",
    textSecondary: darkMode ? "#8E8E93" : "#6D6D70",
    accent: "#007AFF",
    original: darkMode ? "#FF9500" : "#FF9500",
    simplified: darkMode ? "#34C759" : "#34C759",
    hindi: darkMode ? "#AF52DE" : "#AF52DE",
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.background,
        paddingTop: insets.top,
      }}
    >
      <StatusBar style={darkMode ? "light" : "dark"} />

      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingHorizontal: 20,
          paddingVertical: 16,
          borderBottomWidth: 1,
          borderBottomColor: theme.surface,
        }}
      >
        <Text
          style={{
            fontSize: 24,
            fontWeight: "bold",
            color: theme.text,
          }}
        >
          Live Captions
        </Text>

        <View style={{ flexDirection: "row", gap: 16 }}>
          <TouchableOpacity
            onPress={() => setShowSettings(true)}
            style={{
              padding: 8,
              borderRadius: 8,
              backgroundColor: theme.surface,
            }}
          >
            <Settings size={20} color={theme.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Current Caption Display */}
      <View
        style={{
          padding: 20,
          backgroundColor: theme.surface,
          marginHorizontal: 16,
          marginTop: 16,
          borderRadius: 12,
          minHeight: 120,
        }}
      >
        <Text
          style={{
            fontSize: 14,
            fontWeight: "600",
            color: theme.textSecondary,
            marginBottom: 8,
          }}
        >
          LIVE CAPTION
        </Text>

        {currentOriginal ? (
          <View style={{ gap: 12 }}>
            <View>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "600",
                  color: theme.original,
                  marginBottom: 4,
                }}
              >
                Original
              </Text>
              <Text
                style={{
                  fontSize: fontSize,
                  color: theme.text,
                  lineHeight: fontSize * 1.4,
                }}
              >
                {currentOriginal}
              </Text>
            </View>

            {currentSimplified && (
              <View>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: theme.simplified,
                    marginBottom: 4,
                  }}
                >
                  Simplified
                </Text>
                <Text
                  style={{
                    fontSize: fontSize,
                    color: theme.text,
                    lineHeight: fontSize * 1.4,
                  }}
                >
                  {currentSimplified}
                </Text>
              </View>
            )}

            {showHindi && currentHindi && (
              <View>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: theme.hindi,
                    marginBottom: 4,
                  }}
                >
                  Hindi
                </Text>
                <Text
                  style={{
                    fontSize: fontSize,
                    color: theme.text,
                    lineHeight: fontSize * 1.4,
                  }}
                >
                  {currentHindi}
                </Text>
              </View>
            )}
          </View>
        ) : (
          <Text
            style={{
              fontSize: fontSize,
              color: theme.textSecondary,
              fontStyle: "italic",
              textAlign: "center",
              marginTop: 20,
            }}
          >
            {isRecording ? "Listening..." : "Tap the microphone to start"}
          </Text>
        )}

        {processing && (
          <Text
            style={{
              fontSize: 12,
              color: theme.accent,
              textAlign: "center",
              marginTop: 8,
            }}
          >
            Processing...
          </Text>
        )}
      </View>

      {/* Recording Controls */}
      <View
        style={{
          alignItems: "center",
          paddingVertical: 32,
        }}
      >
        <TouchableOpacity
          onPress={isRecording ? stopRecording : startRecording}
          disabled={processing || uploadLoading}
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: isRecording ? "#FF3B30" : theme.accent,
            justifyContent: "center",
            alignItems: "center",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 8,
          }}
        >
          {isRecording ? (
            <Square size={32} color="#FFFFFF" />
          ) : (
            <Mic size={32} color="#FFFFFF" />
          )}
        </TouchableOpacity>

        <Text
          style={{
            fontSize: 16,
            fontWeight: "600",
            color: theme.text,
            marginTop: 12,
          }}
        >
          {isRecording ? "Stop Recording" : "Start Recording"}
        </Text>

        {isRecording && (
          <Text
            style={{
              fontSize: 14,
              color: theme.textSecondary,
              marginTop: 4,
            }}
          >
            Duration: {Math.floor(recorderState.currentTime)}s
          </Text>
        )}
      </View>

      {/* Caption History */}
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 12,
          }}
        >
          <Text
            style={{
              fontSize: 18,
              fontWeight: "600",
              color: theme.text,
            }}
          >
            Caption History
          </Text>

          {captions.length > 0 && (
            <TouchableOpacity
              onPress={clearCaptions}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                backgroundColor: theme.surface,
                borderRadius: 6,
              }}
            >
              <Text
                style={{
                  fontSize: 14,
                  color: theme.accent,
                  fontWeight: "600",
                }}
              >
                Clear
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          showsVerticalScrollIndicator={false}
        >
          {captions.length === 0 ? (
            <View
              style={{
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 40,
              }}
            >
              <Languages size={48} color={theme.textSecondary} />
              <Text
                style={{
                  fontSize: 16,
                  color: theme.textSecondary,
                  textAlign: "center",
                  marginTop: 16,
                }}
              >
                No captions yet{"\n"}Start recording to see live captions
              </Text>
            </View>
          ) : (
            captions.map((caption) => (
              <View
                key={caption.id}
                style={{
                  backgroundColor: theme.surface,
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 12,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    color: theme.textSecondary,
                    marginBottom: 8,
                  }}
                >
                  {caption.timestamp}
                </Text>

                <View style={{ gap: 8 }}>
                  <View>
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: "600",
                        color: theme.original,
                        marginBottom: 2,
                      }}
                    >
                      ORIGINAL
                    </Text>
                    <Text
                      style={{
                        fontSize: fontSize - 2,
                        color: theme.text,
                        lineHeight: (fontSize - 2) * 1.3,
                      }}
                    >
                      {caption.original}
                    </Text>
                  </View>

                  <View>
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: "600",
                        color: theme.simplified,
                        marginBottom: 2,
                      }}
                    >
                      SIMPLIFIED
                    </Text>
                    <Text
                      style={{
                        fontSize: fontSize - 2,
                        color: theme.text,
                        lineHeight: (fontSize - 2) * 1.3,
                      }}
                    >
                      {caption.simplified}
                    </Text>
                  </View>

                  {showHindi && caption.hindi && (
                    <View>
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "600",
                          color: theme.hindi,
                          marginBottom: 2,
                        }}
                      >
                        HINDI
                      </Text>
                      <Text
                        style={{
                          fontSize: fontSize - 2,
                          color: theme.text,
                          lineHeight: (fontSize - 2) * 1.3,
                        }}
                      >
                        {caption.hindi}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </View>

      {/* Settings Modal */}
      <Modal
        visible={showSettings}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View
          style={{
            flex: 1,
            backgroundColor: theme.background,
            paddingTop: insets.top,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingHorizontal: 20,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: theme.surface,
            }}
          >
            <Text
              style={{
                fontSize: 20,
                fontWeight: "bold",
                color: theme.text,
              }}
            >
              Settings
            </Text>

            <TouchableOpacity
              onPress={() => setShowSettings(false)}
              style={{
                padding: 8,
                borderRadius: 8,
                backgroundColor: theme.surface,
              }}
            >
              <X size={20} color={theme.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1, padding: 20 }}>
            {/* Font Size */}
            <View style={{ marginBottom: 32 }}>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "600",
                  color: theme.text,
                  marginBottom: 16,
                }}
              >
                Font Size
              </Text>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                }}
              >
                <Type size={16} color={theme.textSecondary} />
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <TouchableOpacity
                    onPress={() => setFontSize(Math.max(12, fontSize - 2))}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 6,
                      backgroundColor: theme.surface,
                      borderRadius: 6,
                    }}
                  >
                    <Minus size={12} color={theme.text} />
                  </TouchableOpacity>
                  <Text
                    style={{
                      fontSize: 14,
                      color: theme.text,
                      fontWeight: "600",
                    }}
                  >
                    {fontSize}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setFontSize(Math.min(28, fontSize + 2))}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 6,
                      backgroundColor: theme.surface,
                      borderRadius: 6,
                    }}
                  >
                    <Plus size={12} color={theme.text} />
                  </TouchableOpacity>
                </View>
                <Type size={24} color={theme.textSecondary} />
              </View>

              <Text
                style={{
                  fontSize: fontSize,
                  color: theme.text,
                  textAlign: "center",
                  marginTop: 12,
                  padding: 12,
                  backgroundColor: theme.surface,
                  borderRadius: 8,
                }}
              >
                Sample text at {fontSize}px
              </Text>
            </View>

            {/* Dark Mode */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 24,
              }}
            >
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "600",
                  color: theme.text,
                }}
              >
                Dark Mode
              </Text>

              <Switch
                value={darkMode}
                onValueChange={setDarkMode}
                trackColor={{ false: theme.surface, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Hindi Translation */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 24,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "600",
                    color: theme.text,
                  }}
                >
                  Hindi Translation
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    color: theme.textSecondary,
                    marginTop: 2,
                  }}
                >
                  Show Hindi translations of simplified text
                </Text>
              </View>

              <Switch
                value={showHindi}
                onValueChange={setShowHindi}
                trackColor={{ false: theme.surface, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Auto Scroll */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 24,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "600",
                    color: theme.text,
                  }}
                >
                  Auto Scroll
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    color: theme.textSecondary,
                    marginTop: 2,
                  }}
                >
                  Automatically scroll to newest captions
                </Text>
              </View>

              <Switch
                value={autoScroll}
                onValueChange={setAutoScroll}
                trackColor={{ false: theme.surface, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

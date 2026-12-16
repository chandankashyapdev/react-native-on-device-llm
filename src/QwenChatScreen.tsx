import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { useQwenChat } from './useQwenChat';

export default function QwenChatScreen() {
  const { status, progress, error, messages, send, stop, retry } =
    useQwenChat();
  const [input, setInput] = useState('');
  const [imageUri, setImageUri] = useState<string>();
  const [pickError, setPickError] = useState<string>();
  const generating = status === 'generating';

  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text style={styles.text}>
          {progress > 0 && progress < 100
            ? `Downloading model ${progress}%`
            : 'Loading model…'}
        </Text>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>{error}</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.button}
          onPress={retry}
        >
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const pickImage = async () => {
    setPickError(undefined);
    // resizing keeps memory use low and returns a local file
    const result = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
      maxWidth: 768,
      maxHeight: 768,
      quality: 0.9,
    });
    if (result.errorCode) {
      setPickError(result.errorMessage ?? 'Could not open the gallery.');
      return;
    }
    const uri = result.assets?.[0]?.uri;
    if (uri) {
      setImageUri(uri);
    }
  };

  const onPress = () => {
    if (generating) {
      stop();
    } else if (input.trim() || imageUri) {
      send(input, imageUri);
      setInput('');
      setImageUri(undefined);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <FlatList
        data={messages}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.text}>Ask a question or add an image.</Text>
        }
        renderItem={({ item }) => (
          <View
            style={[styles.bubble, item.role === 'user' && styles.userBubble]}
          >
            {item.imageUri ? (
              <Image
                source={{ uri: item.imageUri }}
                style={styles.photo}
                accessibilityLabel="Attached image"
              />
            ) : null}
            <Text style={styles.text}>{item.content || '…'}</Text>
          </View>
        )}
      />
      {pickError || error ? (
        <Text style={styles.error}>{pickError ?? error}</Text>
      ) : null}
      {imageUri ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove selected image"
          style={styles.preview}
          onPress={() => setImageUri(undefined)}
        >
          <Image source={{ uri: imageUri }} style={styles.thumb} />
          <Text style={styles.text}>Remove</Text>
        </Pressable>
      ) : null}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add image"
          style={styles.button}
          disabled={generating}
          onPress={pickImage}
        >
          <Text style={styles.buttonText}>Image</Text>
        </Pressable>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Type a message"
          placeholderTextColor="#667085"
          accessibilityLabel="Message"
          multiline
        />
        <Pressable
          accessibilityRole="button"
          style={styles.button}
          onPress={onPress}
        >
          <Text style={styles.buttonText}>{generating ? 'Stop' : 'Send'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#FFFFFF' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  list: { padding: 16, gap: 8 },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '85%',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F2F4F7',
  },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#D1E9FF' },
  photo: { width: 200, height: 200, borderRadius: 8 },
  text: { color: '#101828', fontSize: 16 },
  error: { color: '#B42318', paddingHorizontal: 16 },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
  },
  thumb: { width: 56, height: 56, borderRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12 },
  input: {
    flex: 1,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 12,
    padding: 12,
    color: '#101828',
  },
  button: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#175CD3',
  },
  buttonText: { color: '#FFFFFF', fontWeight: '600' },
});

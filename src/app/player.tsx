import { useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { clipUri } from '../native/cutter';
import { Header, Screen } from '../ui/kit';

export default function Player() {
  const { file, name } = useLocalSearchParams<{ file: string; name: string }>();
  const player = useVideoPlayer(clipUri(file), (p) => p.play());
  return (
    <Screen>
      <Header title={name} close />
      <VideoView player={player} style={{ flex: 1, marginHorizontal: -24 }} contentFit="contain" nativeControls />
    </Screen>
  );
}

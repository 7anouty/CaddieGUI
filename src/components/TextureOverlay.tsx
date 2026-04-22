import React from 'react';
import { View, StyleSheet, Image } from 'react-native';

const NOISE_TEXTURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADIAAAAyCAMAAAApeotDAAAAM1BMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB9/+0fAAAAEHRSTlMAERITFBUWFxgZGhscHR4fHh+Z7wMAAAABYktHRACIBR1IAAAAl0lEQVRIx+WWSxKEMAxDST6V/v83ZtoG0pYtK9OnmYmTyLJsP/9XkiR5ntm2bS97nvM8S5JlWZ7neZ4pC2VZlnmZp6y8LMuyPM9D86I8z/M8N6/Ly7I8z/Pc78v7sizP8/x9ed+X5Xme5/H7/v2fZZ7neR7P8/6/8jzP83iW5z+WZZ7neT7v/6vMMs/X+P/l/X/P16uK+Dlf7/8f8vV+AX/X1zs9X+8Af4D/X+8Ef4L/X+8K/4RfhN8CfyD+CH8Z/gb/SfyT8VfxB8VfxL8Wfx78ifgn8V/HPxl/Bf9p/Nfzl+M/kf9W/PnyC/PnyS/Nnz+/Pn8BP6F/S/5Z+WP5c+Wv5S+Xv5C/Xf5R+XP5S+Wv5S+Xv5C/Xf5R+Xf5R+Xf5R+Xf5S+Xf5x+XP5i+Wv5i+Xv5+/ff5C/Xf5B/Xf5B/Xf5B/Xf5C/Xf5B/Xf5B/Xf5x/Xv5+/ff9B/Xv59/fv5+/v5+/v58vfz8vfz8vfz9/f39/f39/f39/f3+P/6/vj++P74/vj++P74/vj++P74/vj/ev96/3r/ev96/3r/ev96/3r/ev96/3f9+/37/fv9+/37/f/9+/37/fv9+/37/f/9+/37/fv9+/37/fv9/z//P/8///8///8///8//z//P/8///8///8///8//z//P/8///8///8///8//z//P/8///8///8///8//z/9Bf3Bf9Bf9BfkH8A/wHzX8AAAAASUVORK5CYII=';

export const TextureOverlay = ({ children, style }: { children?: React.ReactNode; style?: any }) => {
  return (
    <View style={[styles.container, style]}>
      {children}
      <View style={styles.overlay} pointerEvents="none">
        <Image 
          source={{ uri: NOISE_TEXTURE }} 
          style={styles.noise}
          resizeMode="repeat"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.04,
  },
  noise: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});

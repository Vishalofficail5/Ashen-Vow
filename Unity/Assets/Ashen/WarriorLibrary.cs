using System;
using UnityEngine;

namespace Ashen {
public sealed class WarriorLibrary : ScriptableObject {
    [Serializable] public class Entry {
        public string label, role;
        public AnimationClip motion;
        public float contact;
    }
    public Entry[] entries;
    public string modelDigest;
    public int sources;
}
}

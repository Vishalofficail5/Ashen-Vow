using System.Collections.Generic;
using UnityEngine;

namespace Ashen {
public static class Shield {
    public static Edge StrikeEdge(Transform socket){
        // fixed: a centre line misses hits made by the wide upper face of the shield.
        return new Edge(socket.TransformPoint(-.29f,.12f,.10f),socket.TransformPoint(.29f,.12f,.10f));
    }
    // Silhouette traced in pixels on the 1024 x 1536 portrait. Cut the background
    // out with geometry so the rolled edge, boss and back cast a single shadow.
    static readonly Vector2[] profile={
        new Vector2(7,1),new Vector2(35,30),new Vector2(76,87),new Vector2(113,150),
        new Vector2(151,231),new Vector2(183,315),new Vector2(203,371),
        new Vector2(370,374),new Vector2(530,365),new Vector2(680,349),
        new Vector2(800,327),new Vector2(897,300),new Vector2(1000,266),
        new Vector2(1100,226),new Vector2(1200,185),new Vector2(1295,135),
        new Vector2(1388,85),new Vector2(1475,33),new Vector2(1520,1)
    };
    public static void Fit(Transform socket){
        var image=Resources.Load<Texture2D>("VowShield");
        if(!image) throw new System.InvalidOperationException("Missing VowShield.png");
        foreach(var old in socket.GetComponentsInChildren<MeshRenderer>()) old.enabled=false;
        var verts=new List<Vector3>(); var uv=new List<Vector2>();
        var face=new List<int>();var rim=new List<int>();
        const int cols=20;
        int stride=cols+1,half=profile.Length*stride;
        void Quad(List<int> indices,int a,int b,int c,int d){
            indices.AddRange(new[]{a,b,c,a,c,d});
        }
        for(int layer=0;layer<2;layer++){
            for(int row=0;row<profile.Length;row++){
                float y=profile[row].x;
                for(int col=0;col<=cols;col++){
                    float x=(2f*col/cols-1)*profile[row].y;
                    int i=verts.Count;
                    verts.Add(new Vector3(x*.00081f,(727-y)*.00081f,.137f-.064f*x*x/(374*374)-layer*.047f));
                    uv.Add(new Vector2(.5f+x/1024,1-y/1536));
                    if(row>0 && col>0){
                        if(layer==0) Quad(face,i-stride-1,i-1,i,i-stride);
                        else Quad(rim,i-stride-1,i-stride,i,i-1);
                    }
                }
            }
        }
        for(int row=1;row<profile.Length;row++){
            int l=row*stride,r=l+cols;
            Quad(rim,l-stride,l-stride+half,l+half,l);
            Quad(rim,r-stride,r,r+half,r-stride+half);
        }
        for(int i=0;i<cols;i++){
            Quad(rim,i,i+1,i+1+half,i+half);
            int j=half-stride+i;
            Quad(rim,j,j+half,j+1+half,j+1);
        }
        var mesh=new Mesh{name="Vaulted kite shield"};
        mesh.SetVertices(verts);mesh.SetUVs(0,uv);mesh.subMeshCount=2;
        mesh.SetTriangles(face,0);mesh.SetTriangles(rim,1);mesh.RecalculateNormals();mesh.RecalculateBounds();
        var body=Pack.Child(socket,"Gilt kite shield").gameObject;
        body.AddComponent<MeshFilter>().sharedMesh=mesh;
        var front=new Material(Resources.Load<Shader>("Gilt")){mainTexture=image};
        var bronze=new Material(front);
        bronze.SetFloat("_Reverse",1);
        body.AddComponent<MeshRenderer>().sharedMaterials=new[]{front,bronze};
        // Grip passes through the left palm. Rivet posts join it to the curved back.
        for(int i=-1;i<=1;i++){
            var grip=GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Object.Destroy(grip.GetComponent<Collider>());
            grip.transform.SetParent(socket,false);
            grip.transform.localPosition=new Vector3(0,i*.093f,i==0?0:.046f);
            grip.transform.localRotation=Quaternion.Euler(i==0?0:90,0,0);
            grip.transform.localScale=new Vector3(.036f,i==0?.097f:.05f,.036f);
            grip.GetComponent<Renderer>().sharedMaterial=bronze;
        }
    }
}
}
